import asyncio
import hashlib
import json
from datetime import UTC, date, datetime

import httpx
from pydantic import BaseModel, Field, ValidationError

from app.core.errors import ProviderError
from app.schemas.domain import Competition, Game, Source, Status, Team


class Envelope(BaseModel):
    response: list | dict
    errors: dict | list = Field(default_factory=dict)
    paging: dict = Field(default_factory=dict)


class APIFootball:
    sport = "football"
    base_url = "https://v3.football.api-sports.io"

    def __init__(self, settings, store, transport=None, sleep=asyncio.sleep):
        self.settings, self.store, self.sleep = settings, store, sleep
        self.observed_at = datetime.now(UTC)
        self.client = httpx.AsyncClient(
            base_url=self.base_url,
            timeout=20,
            headers={"x-apisports-key": settings.api_football_key.get_secret_value()},
            transport=transport,
        )

    async def close(self):
        await self.client.aclose()

    async def request(self, endpoint: str, params: dict | None = None, ttl: int = 900) -> list:
        if not self.settings.api_football_key.get_secret_value():
            raise ProviderError("API_FOOTBALL_KEY no configurada", 503)
        if not self.settings.external_services_enabled:
            raise ProviderError("Servicios externos desactivados en el perfil local", 503)
        params = {k: v for k, v in (params or {}).items() if v is not None}
        key = (
            "football:"
            + hashlib.sha256(json.dumps([endpoint, params], sort_keys=True).encode()).hexdigest()
        )
        cached = self.store.cache_get(key) if ttl > 0 else None
        if cached:
            self.observed_at = datetime.fromisoformat(
                cached.get("fetched_at", datetime.now(UTC).isoformat())
            )
            return cached["response"]
        for attempt in range(3):
            day = datetime.now(UTC).date()
            self.store.reserve_budget(f"football:{day}", 1, self.settings.api_daily_budget)
            retry = None
            try:
                response = await self.client.get(endpoint, params=params)
                if response.status_code == 429 or response.status_code >= 500:
                    try:
                        retry = min(
                            max(float(response.headers.get("retry-after", 2**attempt)), 0), 30
                        )
                    except ValueError:
                        retry = 2**attempt
                    raise httpx.HTTPStatusError(
                        "Temporal", request=response.request, response=response
                    )
                response.raise_for_status()
                if response.status_code == 204:
                    return []
                envelope = Envelope.model_validate(response.json())
                if envelope.errors:
                    # API-Sports also reports rate limits inside HTTP 200 responses.
                    error_keys = str(envelope.errors).lower()
                    if any(k in error_keys for k in ("rate", "limit", "requests")) and attempt < 2:
                        await self.sleep(2**attempt)
                        continue
                    raise ProviderError(
                        "API-Football rechazó la consulta; revisa plan, cuota y parámetros"
                    )
                if envelope.paging.get("total", 1) > 1:
                    raise ProviderError(
                        "Respuesta paginada incompleta: dividir la consulta por fecha/equipo"
                    )
                items = (
                    envelope.response
                    if isinstance(envelope.response, list)
                    else [envelope.response]
                )
                self.observed_at = datetime.now(UTC)
                if ttl > 0:
                    self.store.cache_set(
                        key, {"response": items, "fetched_at": self.observed_at.isoformat()}, ttl
                    )
                return items
            except (httpx.TimeoutException, httpx.NetworkError):
                if attempt == 2:
                    raise ProviderError("API-Football no responde; inténtalo más tarde") from None
                await self.sleep(2**attempt)
            except httpx.HTTPStatusError as exc:
                if retry is None or attempt == 2:
                    raise ProviderError(
                        f"API-Football devolvió HTTP {exc.response.status_code}"
                    ) from None
                await self.sleep(retry)
            except (ValidationError, ValueError):
                raise ProviderError("Respuesta inválida de API-Football") from None
        raise ProviderError("API-Football no pudo completar la consulta")

    async def countries(self):
        return await self.request("/countries", ttl=86400)

    async def seasons(self):
        return await self.request("/leagues/seasons", ttl=86400)

    async def teams(self, league: int, season: int):
        return await self.request("/teams", {"league": league, "season": season}, ttl=86400)

    async def account_status(self) -> dict:
        # /status includes personal account data: never cache or return that part.
        rows = await self.request("/status", ttl=0)
        data = rows[0] if rows else {}
        subscription = data.get("subscription", {})
        return {
            "active": subscription.get("active"),
            "plan": subscription.get("plan"),
            "requests": data.get("requests", {}),
            "observed_at": self.observed_at.isoformat(),
        }

    def normalize_team(self, team: dict) -> Team:
        return Team(
            id=self.store.canonical_id("api-football", "team", team["id"]),
            name=team["name"],
            short_name=team.get("code") or team["name"][:3].upper(),
            external_id=team["id"],
        )

    async def competitions(self) -> list[Competition]:
        rows = await self.request(
            "/leagues",
            {"id": self.settings.football_league_id, "season": self.settings.football_season},
            ttl=86400,
        )
        result = []
        for row in rows:
            season = next(
                (
                    s
                    for s in row.get("seasons", [])
                    if s.get("year") == self.settings.football_season
                ),
                None,
            )
            if season:
                result.append(self.normalize_competition(row, season))
        return result

    def normalize_competition(self, row: dict, season: dict) -> Competition:
        league = row["league"]
        return Competition(
            id=self.store.canonical_id("api-football", "competition", league["id"]),
            name=league["name"],
            country=row.get("country", {}).get("name") or "Internacional",
            season=season["year"],
            external_id=league["id"],
            coverage=season.get("coverage", {}),
            demo=False,
        )

    async def coverage(self, league: int, season: int) -> dict:
        rows = await self.request("/leagues", {"id": league, "season": season}, ttl=86400)
        for row in rows:
            for entry in row.get("seasons", []):
                if entry.get("year") == season:
                    competition = self.normalize_competition(row, entry)
                    self.store.save_competition(competition)
                    return entry.get("coverage", {})
        raise ProviderError(
            "Liga/temporada sin cobertura verificable; revisa acceso del plan y parámetros", 422
        )

    async def games_by_date(self, day: date) -> list[Game]:
        rows = await self.request(
            "/fixtures",
            {
                "date": day.isoformat(),
                "timezone": self.settings.app_timezone,
                "league": self.settings.football_league_id,
                "season": self.settings.football_season,
            },
            ttl=300,
        )
        return [self.normalize_game(row) for row in rows]

    async def historical_games(self, league: int, season: int) -> list[Game]:
        rows = await self.request("/fixtures", {"league": league, "season": season}, ttl=3600)
        return [self.normalize_game(row) for row in rows]

    async def recent_games(self, team: int, count: int = 20):
        return await self.request("/fixtures", {"team": team, "last": count}, ttl=3600)

    async def head_to_head(self, home: int, away: int):
        return await self.request(
            "/fixtures/headtohead", {"h2h": f"{home}-{away}", "last": 10}, ttl=3600
        )

    async def team_statistics(self, team: int, league: int, season: int):
        # This endpoint returns an object rather than the usual response list.
        rows = await self.request_team_stats(team, league, season)
        return rows

    async def request_team_stats(self, team: int, league: int, season: int):
        # Reuse the envelope/retry/cache pipeline by normalizing object envelopes in transport.
        return await self.request(
            "/teams/statistics", {"team": team, "league": league, "season": season}, ttl=3600
        )

    async def optional(self, game: Game, kind: str) -> list:
        coverage = await self.coverage(game.competition.external_id, game.competition.season)
        keys = {
            "statistics": ("fixtures", "statistics_fixtures"),
            "lineups": ("fixtures", "lineups"),
            "injuries": ("injuries",),
        }
        value = coverage
        for key in keys[kind]:
            value = value.get(key, False) if isinstance(value, dict) else False
        if not value:
            return []
        endpoints = {
            "statistics": "/fixtures/statistics",
            "lineups": "/fixtures/lineups",
            "injuries": "/injuries",
        }
        return await self.request(
            endpoints[kind], {"fixture": game.external_id}, ttl=14400 if kind == "injuries" else 900
        )

    def normalize_game(self, row: dict) -> Game:
        try:
            fixture, league = row["fixture"], row["league"]
            raw_status = fixture["status"]["short"]
            status = (
                Status.finished
                if raw_status in {"FT", "AET", "PEN"}
                else Status.live
                if raw_status in {"1H", "HT", "2H", "ET", "BT", "P", "LIVE", "INT", "SUSP"}
                else Status.postponed
                if raw_status in {"PST", "TBD"}
                else Status.cancelled
                if raw_status in {"CANC", "ABD", "AWD", "WO"}
                else Status.scheduled
                if raw_status == "NS"
                else Status.postponed
            )

            def team(side):
                t = row["teams"][side]
                return self.normalize_team(t)

            competition = next(
                (
                    c
                    for c in self.store.competitions(False)
                    if c.external_id == league["id"] and c.season == league["season"]
                ),
                None,
            )
            if not competition:
                competition = Competition(
                    id=self.store.canonical_id("api-football", "competition", league["id"]),
                    name=league["name"],
                    country=league.get("country") or "Internacional",
                    season=league["season"],
                    external_id=league["id"],
                    demo=False,
                )
            fulltime = row.get("score", {}).get("fulltime") or {}
            return Game(
                id=self.store.canonical_id("api-football", "game", fixture["id"]),
                competition=competition,
                home=team("home"),
                away=team("away"),
                starts_at=datetime.fromisoformat(fixture["date"]),
                status=status,
                home_score=row.get("goals", {}).get("home"),
                away_score=row.get("goals", {}).get("away"),
                regulation_home=fulltime.get("home"),
                regulation_away=fulltime.get("away"),
                venue=(fixture.get("venue") or {}).get("name"),
                elapsed=fixture["status"].get("elapsed"),
                external_id=fixture["id"],
                source=Source(
                    id=f"api-football:fixture:{fixture['id']}",
                    name="API-Football / API-Sports",
                    url="https://www.api-football.com/",
                    updated_at=self.observed_at,
                    demo=False,
                ),
                # Observed finalization time; deliberately conservative for temporal training.
                finished_at=self.observed_at if status == Status.finished else None,
            )
        except (KeyError, TypeError, ValueError, ValidationError):
            raise ProviderError(
                "Partido incompleto o inválido en la respuesta del proveedor"
            ) from None
