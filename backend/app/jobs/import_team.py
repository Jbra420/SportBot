"""Add a team to the catalog from football-data.org (2 requests at most, cached).

Finds the team by name inside one accessible competition (e.g. CL), then stores
its recent and upcoming games with crests, using the same rules as the matchup
refresh: verified identities only, no merges by name, no duplicates with other
sources. The free plan only returns games of competitions it includes.
"""

import argparse
import asyncio
import json
from datetime import UTC, datetime, timedelta

from app.core.config import get_settings
from app.core.errors import DomainError
from app.db.session import make_database
from app.providers.football_data import PROVIDER, FootballData
from app.repositories.store import Store
from app.services.refresh import LOOKAHEAD_DAYS, LOOKBACK_DAYS, _Ingest, normalize
from app.services.sports import SportsService


def pick(teams: list[dict], query: str) -> dict:
    wanted = normalize(query)
    exact = [t for t in teams if normalize(t.get("name") or "") == wanted]
    matches = exact or [t for t in teams if wanted in normalize(t.get("name") or "")]
    if len(matches) != 1:
        names = ", ".join(t.get("name", "?") for t in matches[:6]) or "ninguno"
        raise DomainError(f"«{query}» debe identificar un solo equipo (encontrados: {names})", 404)
    return matches[0]


async def run(competition: str, query: str) -> dict:
    settings = get_settings()
    engine, sessions = make_database(settings.database_url)
    store = Store(sessions)
    client = FootballData(settings, store)
    try:
        listing, _, _ = await client.competition_teams(competition)
        team = pick(listing.get("teams") or [], query)
        entity = store.canonical_id(PROVIDER, "team", team["id"])
        today = datetime.now(UTC).date()
        payload, observed, cached = await client.team_matches(
            str(team["id"]),
            today - timedelta(days=LOOKBACK_DAYS),
            today + timedelta(days=LOOKAHEAD_DAYS),
        )
        saved, known, skipped = _Ingest(SportsService(store, settings), client).matches(
            payload, observed
        )
        if crest := team.get("crest"):
            store.set_team_crest(str(entity), crest)
        return {
            "team": team.get("name"),
            "football_data_id": team["id"],
            "entity_id": str(entity),
            "games_saved": saved,
            "already_stored": known,
            "skipped": skipped,
            "competitions": sorted({m["competition"]["code"] for m in payload.get("matches", [])}),
            "requests_used": client.requests,
            "from_cache": cached,
        }
    finally:
        await client.close()
        engine.dispose()


def main():
    parser = argparse.ArgumentParser(description="Añadir un equipo desde football-data.org")
    parser.add_argument("name", help="Nombre del equipo, p. ej. Galatasaray")
    parser.add_argument("--competition", default="CL", help="Competición accesible donde juega")
    args = parser.parse_args()
    try:
        print(
            json.dumps(asyncio.run(run(args.competition, args.name)), indent=2, ensure_ascii=False)
        )
    except DomainError as exc:
        print(json.dumps({"error": {"code": exc.code, "message": exc.message}}, ensure_ascii=False))
        raise SystemExit(1) from None


if __name__ == "__main__":
    main()
