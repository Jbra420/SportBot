"""football-data.org v4 client (free plan): team matches and head-to-head.

Explicit opt-in (FOOTBALL_DATA_ENABLED + token). Every network call reserves the
shared daily budget, respects the 10 requests/minute plan limit and is cached, so
repeated refreshes of the same pair do not spend requests.
"""

import asyncio
import hashlib
import json
import time
from collections import deque
from datetime import UTC, datetime

import httpx

from app.core.errors import ProviderError
from app.schemas.domain import Competition, Game, Source, Status, Team

PROVIDER = "football-data"
BASE_URL = "https://api.football-data.org/v4"
PER_MINUTE = 10

STATUS = {
    "SCHEDULED": Status.scheduled,
    "TIMED": Status.scheduled,
    "IN_PLAY": Status.live,
    "PAUSED": Status.live,
    "LIVE": Status.live,
    "EXTRA_TIME": Status.live,
    "PENALTY_SHOOTOUT": Status.live,
    "FINISHED": Status.finished,
    # Awarded results are final but not played: kept without a regulation score.
    "AWARDED": Status.finished,
    "SUSPENDED": Status.postponed,
    "POSTPONED": Status.postponed,
    "CANCELLED": Status.cancelled,
}


class _MinuteWindow:
    """In-process sliding window for the plan's per-minute limit."""

    def __init__(self, limit=PER_MINUTE, clock=time.monotonic):
        self.limit, self.clock, self.calls, self.lock = limit, clock, deque(), asyncio.Lock()

    async def acquire(self, sleep):
        async with self.lock:
            while True:
                now = self.clock()
                while self.calls and now - self.calls[0] >= 60:
                    self.calls.popleft()
                if len(self.calls) < self.limit:
                    self.calls.append(now)
                    return
                await sleep(60 - (now - self.calls[0]) + 0.1)


_window = _MinuteWindow()


def _pair(node: dict | None) -> tuple[int | None, int | None]:
    """Score nodes appear as {home, away} or {homeTeam, awayTeam} in the docs."""
    node = node or {}
    home = node.get("home", node.get("homeTeam"))
    away = node.get("away", node.get("awayTeam"))
    valid = all(type(v) is int and v >= 0 for v in (home, away))
    return (home, away) if valid else (None, None)


def scores(match: dict) -> tuple[tuple, tuple]:
    """(final score without shootout, 90-minute score). Never inferred when missing."""
    score = match.get("score") or {}
    duration = score.get("duration", "REGULAR")
    full = _pair(score.get("fullTime"))
    if match.get("status") == "AWARDED":
        return full, (None, None)
    if duration == "REGULAR":
        return full, full
    regular = _pair(score.get("regularTime"))
    extra = _pair(score.get("extraTime"))
    if None in regular:
        return (None, None), (None, None)
    final = (regular[0] + extra[0], regular[1] + extra[1]) if None not in extra else regular
    return final, regular


def _parse_time(value: str) -> datetime:
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        raise ValueError("fecha sin zona horaria")
    return parsed


class FootballData:
    def __init__(self, settings, store, transport=None, sleep=asyncio.sleep, window=None):
        self.settings, self.store, self.sleep = settings, store, sleep
        self.window = window or _window
        self.requests = 0
        self.client = httpx.AsyncClient(
            base_url=BASE_URL,
            timeout=20,
            headers={"X-Auth-Token": settings.football_data_token.get_secret_value()},
            transport=transport,
        )

    @staticmethod
    def availability(settings) -> str | None:
        if not settings.football_data_enabled:
            return "football-data.org no está activado (FOOTBALL_DATA_ENABLED=false)"
        if not settings.football_data_token.get_secret_value():
            return "Falta FOOTBALL_DATA_TOKEN en backend/.env"
        if settings.demo:
            return "La actualización real no se mezcla con el modo demo"
        return None

    async def close(self):
        await self.client.aclose()

    async def request(self, path: str, params: dict | None = None) -> tuple[dict, datetime, bool]:
        """Returns (payload, observed_at, from_cache)."""
        if reason := self.availability(self.settings):
            raise ProviderError(reason, 503)
        params = {k: v for k, v in (params or {}).items() if v is not None}
        key = (
            f"{PROVIDER}:"
            + hashlib.sha256(json.dumps([path, params], sort_keys=True).encode()).hexdigest()
        )
        if cached := self.store.cache_get(key):
            return cached["payload"], datetime.fromisoformat(cached["fetched_at"]), True
        for attempt in range(2):
            await self.window.acquire(self.sleep)
            self.store.reserve_budget(
                f"{PROVIDER}:{datetime.now(UTC).date()}",
                1,
                self.settings.football_data_daily_budget,
            )
            self.requests += 1
            try:
                response = await self.client.get(path, params=params)
            except (httpx.TimeoutException, httpx.NetworkError):
                if attempt:
                    raise ProviderError(
                        "football-data.org no responde; inténtalo más tarde"
                    ) from None
                await self.sleep(2)
                continue
            if response.status_code == 429 and not attempt:
                await self.sleep(self._reset_seconds(response))
                continue
            if response.status_code in (401, 403):
                raise ProviderError(
                    "football-data.org rechazó el acceso: revisa el token o si la competición "
                    "está incluida en tu plan",
                    502,
                )
            if response.status_code == 404:
                raise ProviderError("football-data.org no encontró el recurso solicitado", 404)
            if response.status_code >= 400:
                raise ProviderError(f"football-data.org devolvió HTTP {response.status_code}")
            try:
                payload = response.json()
            except ValueError:
                raise ProviderError("Respuesta inválida de football-data.org") from None
            observed = datetime.now(UTC)
            self.store.cache_set(
                key,
                {"payload": payload, "fetched_at": observed.isoformat()},
                self.settings.football_data_cache_hours * 3600,
            )
            return payload, observed, False
        raise ProviderError("football-data.org limitó las solicitudes; espera un minuto", 429)

    @staticmethod
    def _reset_seconds(response) -> float:
        try:
            return min(max(float(response.headers.get("X-RequestCounter-Reset", 60)), 1), 65)
        except ValueError:
            return 60

    async def team_matches(self, team_id: str, date_from, date_to):
        return await self.request(
            f"/teams/{team_id}/matches",
            {"dateFrom": date_from.isoformat(), "dateTo": date_to.isoformat()},
        )

    async def head_to_head(self, match_id: str, limit: int = 10):
        return await self.request(f"/matches/{match_id}/head2head", {"limit": limit})

    async def competition_teams(self, code: str, season: int | None = None):
        return await self.request(f"/competitions/{code}/teams", {"season": season})

    # --- mapping -------------------------------------------------------------

    def team(self, node: dict, entity_id) -> Team:
        name = node.get("name") or node.get("shortName") or "Equipo sin nombre"
        tla = (node.get("tla") or "").strip()
        return Team(
            id=entity_id,
            name=name,
            short_name=(tla or "".join(p[0] for p in name.split())[:3]).upper()[:4],
            external_id=node.get("id") if type(node.get("id")) is int else None,
            crest=node.get("crest") if isinstance(node.get("crest"), str) else None,
        )

    def competition(self, match: dict) -> Competition:
        node = match.get("competition") or {}
        season = match.get("season") or {}
        year = int(str(season.get("startDate", ""))[:4])
        return Competition(
            id=self.store.canonical_id(PROVIDER, "competition", f"{node['id']}:{year}"),
            name=node.get("name") or "Competición",
            country=(match.get("area") or {}).get("name", ""),
            season=year,
            external_id=node["id"],
            coverage={"fixtures": {"statistics_fixtures": False, "lineups": False}},
            demo=False,
        )

    def game(self, match: dict, home: Team, away: Team, observed_at: datetime) -> Game:
        status = STATUS.get(match.get("status", ""))
        if status is None:
            raise ValueError("estado desconocido")
        (fh, fa), (rh, ra) = scores(match) if status == Status.finished else ((None, None),) * 2
        updated = match.get("lastUpdated")
        finished_at = None
        if status == Status.finished:
            last = _parse_time(updated) if updated else observed_at
            finished_at = min(last, observed_at)
        return Game(
            id=self.store.canonical_id(PROVIDER, "game", match["id"]),
            competition=self.competition(match),
            home=home,
            away=away,
            starts_at=_parse_time(match["utcDate"]),
            time_precision="exact",
            status=status,
            home_score=fh,
            away_score=fa,
            regulation_home=rh,
            regulation_away=ra,
            external_id=match["id"],
            finished_at=finished_at,
            source=Source(
                id=f"{PROVIDER}:{match['id']}",
                name="football-data.org",
                url=f"{BASE_URL}/matches/{match['id']}",
                updated_at=observed_at,
                demo=False,
            ),
        )
