"""Review and confirm team correspondences with football-data.org (1 request).

Default is a dry run that prints proposals: a football-data.org team is proposed
for a catalog team only when their normalized names are identical and unique.
Nothing is linked until the operator re-runs with --apply after reviewing it.
Teams without a proposal can be linked by hand with app.jobs.link_entity.
"""

import argparse
import asyncio
import json

from app.core.config import get_settings
from app.core.errors import DomainError
from app.db.session import make_database
from app.providers.football_data import PROVIDER, FootballData
from app.repositories.store import Store
from app.schemas.domain import Team
from app.services.matchup import _known_teams
from app.services.refresh import normalize


def propose(store: Store, teams: list[dict]) -> dict:
    catalog = _known_teams(
        g for g in store.team_games(False) if not g.source.id.startswith(f"{PROVIDER}:")
    )
    by_name: dict[str, list] = {}
    for team in catalog.values():
        by_name.setdefault(normalize(team.name), []).append(team)
    proposals, unmatched, linked = [], [], []
    for node in teams:
        if type(node.get("id")) is not int:
            continue
        current = store.linked_entity(PROVIDER, "team", node["id"])
        if current:
            linked.append({"football_data": node.get("name"), "entity_id": str(current)})
            continue
        candidates = by_name.get(normalize(node.get("name") or ""), [])
        if len(candidates) == 1:
            proposals.append(
                {
                    "football_data_id": node["id"],
                    "football_data": node.get("name"),
                    "catalog": candidates[0].name,
                    "entity_id": str(candidates[0].id),
                }
            )
        else:
            unmatched.append(
                {
                    "football_data_id": node["id"],
                    "football_data": node.get("name"),
                    "reason": "sin coincidencia única en el catálogo"
                    if not candidates
                    else "varias coincidencias; vincula a mano",
                }
            )
    return {"proposals": proposals, "unmatched": unmatched, "already_linked": linked}


async def run(code: str, season: int | None, apply: bool) -> dict:
    settings = get_settings()
    engine, sessions = make_database(settings.database_url)
    store = Store(sessions)
    client = FootballData(settings, store)
    try:
        payload, observed, cached = await client.competition_teams(code, season)
        result = propose(store, payload.get("teams") or [])
        applied, crests = [], 0
        if apply:
            for item in result["proposals"]:
                store.bind_external_id(
                    PROVIDER, "team", str(item["football_data_id"]), item["entity_id"]
                )
                applied.append(item["catalog"])
            for node in payload.get("teams") or []:
                crest = Team.provider_crest_only(node.get("crest"))
                entity = store.linked_entity(PROVIDER, "team", node.get("id"))
                if crest and entity and store.set_team_crest(str(entity), crest):
                    crests += 1
        return {
            "competition": code,
            "season": season,
            "observed_at": observed.isoformat(),
            "from_cache": cached,
            "applied": applied,
            "crests": crests,
            "dry_run": not apply,
            **result,
        }
    finally:
        await client.close()
        engine.dispose()


def main():
    parser = argparse.ArgumentParser(
        description="Proponer y confirmar correspondencias de equipos con football-data.org"
    )
    parser.add_argument("--competition", default="PL", help="Código, p. ej. PL, PD, SA, BL1")
    parser.add_argument("--season", type=int, help="Año de inicio; por defecto la vigente")
    parser.add_argument(
        "--apply", action="store_true", help="Guardar las propuestas tras revisarlas"
    )
    args = parser.parse_args()
    try:
        print(
            json.dumps(
                asyncio.run(run(args.competition, args.season, args.apply)),
                indent=2,
                ensure_ascii=False,
            )
        )
    except DomainError as exc:
        print(json.dumps({"error": {"code": exc.code, "message": exc.message}}, ensure_ascii=False))
        raise SystemExit(1) from None


if __name__ == "__main__":
    main()
