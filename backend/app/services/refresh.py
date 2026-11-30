"""On-demand refresh of a pair's recent form and head-to-head from football-data.org.

Only teams with a verified identity link are queried. Rivals that already exist in
the catalog under another source but are not linked are skipped, never merged by
name. A game already stored from another source on the same day is linked, not
duplicated or overwritten.
"""

import re
import unicodedata
from datetime import UTC, datetime, timedelta

from app.core.errors import DomainError
from app.providers.football_data import PROVIDER, FootballData
from app.schemas.refresh import RefreshHeadToHead, RefreshReport, RefreshTeam
from app.services.matchup import _known_teams

LOOKBACK_DAYS = 200
LOOKAHEAD_DAYS = 60


def normalize(name: str) -> str:
    # Accent-insensitive (Fenerbahçe = Fenerbahce, Beşiktaş = Besiktas, ı = i).
    text = unicodedata.normalize("NFKD", name.replace("ı", "i").replace("İ", "I"))
    text = "".join(c for c in text if not unicodedata.combining(c))
    text = text.casefold().replace("&", " and ")
    text = re.sub(r"[^a-z0-9 ]+", " ", text)
    words = [w for w in text.split() if w not in {"fc", "afc", "cf", "sc", "sk", "jk"}]
    return " ".join(words)


class _Ingest:
    def __init__(self, service, client: FootballData):
        self.store, self.client = service.store, client
        catalog = _known_teams(
            g for g in self.store.team_games(False) if not g.source.id.startswith(f"{PROVIDER}:")
        )
        self.unlinked_catalog = {
            normalize(team.name): team.name
            for identity, team in catalog.items()
            if self.store.external_id_for(PROVIDER, "team", identity) is None
        }

    def _side(self, node: dict):
        if type(node.get("id")) is not int:
            return None, "equipo sin identificador en la fuente"
        linked = self.store.linked_entity(PROVIDER, "team", node["id"])
        if linked:
            return self.client.team(node, linked), None
        name = node.get("name") or ""
        if normalize(name) in self.unlinked_catalog:
            return None, (
                f"{name}: existe en tu catálogo sin correspondencia verificada con "
                "football-data.org; vincúlalo antes de importar sus partidos"
            )
        return self.client.team(node, self.store.canonical_id(PROVIDER, "team", node["id"])), None

    def matches(self, payload: dict, observed_at: datetime):
        saved = known = 0
        skipped = []
        for match in payload.get("matches") or []:
            try:
                home, why_home = self._side(match.get("homeTeam") or {})
                away, why_away = self._side(match.get("awayTeam") or {})
                if why_home or why_away:
                    skipped.append(why_home or why_away)
                    continue
                starts = datetime.fromisoformat(match["utcDate"].replace("Z", "+00:00"))
                existing = self.store.game_between_on(home.id, away.id, starts.date())
                if existing and not existing.source.id.startswith(f"{PROVIDER}:"):
                    try:
                        self.store.bind_external_id(PROVIDER, "game", str(match["id"]), existing.id)
                    except DomainError:
                        pass
                    known += 1
                    continue
                self.store.save_game(self.client.game(match, home, away, observed_at))
                saved += 1
            except (KeyError, TypeError, ValueError):
                skipped.append("encuentro con datos incompletos en la fuente; no se importa")
        return saved, known, sorted(set(skipped))


async def refresh_matchup(service, selection, client: FootballData | None = None) -> RefreshReport:
    settings = service.settings
    if reason := FootballData.availability(settings):
        raise DomainError(reason, 503, "provider_unavailable")
    teams = _known_teams(service.store.team_games(False))
    for identity in (selection.home_team, selection.away_team):
        if identity not in teams:
            raise DomainError("Equipo sin datos de fútbol observados", 404)
    own = client is None
    client = client or FootballData(settings, service.store)
    try:
        ingest = _Ingest(service, client)
        today = datetime.now(UTC).date()
        results, fetched = [], {}
        for identity in (selection.home_team, selection.away_team):
            team = teams[identity]
            external = service.store.external_id_for(PROVIDER, "team", identity)
            if external is None:
                results.append(
                    RefreshTeam(
                        team_id=identity,
                        name=team.name,
                        status="unlinked",
                        message=(
                            "Sin correspondencia verificada con football-data.org. "
                            "Ejecuta: python -m app.jobs.link_football_data"
                        ),
                    )
                )
                continue
            try:
                payload, observed, cached = await client.team_matches(
                    external,
                    today - timedelta(days=LOOKBACK_DAYS),
                    today + timedelta(days=LOOKAHEAD_DAYS),
                )
            except DomainError as exc:
                results.append(
                    RefreshTeam(
                        team_id=identity, name=team.name, status="error", message=exc.message
                    )
                )
                continue
            fetched[external] = payload
            saved, known, skipped = ingest.matches(payload, observed)
            results.append(
                RefreshTeam(
                    team_id=identity,
                    name=team.name,
                    status="cached" if cached else "updated",
                    message=(
                        "Datos en caché; no se gastaron solicitudes"
                        if cached
                        else "Partidos recientes y próximos actualizados"
                    ),
                    observed_at=observed,
                    games_saved=saved,
                    already_stored=known,
                    skipped=skipped,
                )
            )
        h2h = await _head_to_head(service, client, ingest, fetched)
        return RefreshReport(
            teams=results,
            head_to_head=h2h,
            requests_used=client.requests,
            daily_budget=settings.football_data_daily_budget,
            cache_hours=settings.football_data_cache_hours,
            finished_at=datetime.now(UTC),
        )
    finally:
        if own:
            await client.close()


async def _head_to_head(service, client, ingest, fetched) -> RefreshHeadToHead:
    if len(fetched) != 2:
        return RefreshHeadToHead(
            status="skipped",
            message="Los duelos directos requieren ambos equipos vinculados y consultados",
        )
    ids = {int(k) for k in fetched}
    reference = None
    for payload in fetched.values():
        for match in payload.get("matches") or []:
            sides = {
                (match.get("homeTeam") or {}).get("id"),
                (match.get("awayTeam") or {}).get("id"),
            }
            if sides == ids and match.get("id") is not None:
                reference = match["id"]
                break
        if reference:
            break
    if reference is None:
        return RefreshHeadToHead(
            status="no_reference",
            message=(
                "La fuente no tiene un partido reciente o próximo entre ambos equipos para "
                "consultar sus duelos directos; se usan los almacenados"
            ),
        )
    try:
        payload, observed, cached = await client.head_to_head(str(reference))
    except DomainError as exc:
        return RefreshHeadToHead(status="error", message=exc.message)
    saved, known, _ = ingest.matches(payload, observed)
    return RefreshHeadToHead(
        status="cached" if cached else "updated",
        message="Duelos directos en caché" if cached else "Duelos directos actualizados",
        observed_at=observed,
        games_saved=saved,
        already_stored=known,
    )
