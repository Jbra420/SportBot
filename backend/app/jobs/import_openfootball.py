"""Explicit, offline import of one pinned CC0 historical season. Never a live fallback."""

import argparse
import hashlib
import json
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path

from app.core.config import get_settings
from app.core.errors import DomainError
from app.db.session import make_database
from app.repositories.store import Store
from app.schemas.domain import Competition, Game, Source, Status, Team

DATA_DIRECTORY = Path(__file__).resolve().parents[2] / "data" / "openfootball"


def dataset_directory(name: str | None) -> Path:
    """Default pinned EPL dataset, or a reviewed sibling folder (e.g. tr-2025-26)."""
    if not name:
        return DATA_DIRECTORY
    if not name.replace("-", "").isalnum():
        raise DomainError("Nombre de dataset inválido", 422)
    path = DATA_DIRECTORY / name
    if not (path / "manifest.json").is_file():
        raise DomainError(f"Dataset {name} no encontrado", 404)
    return path


def _ft(score):
    """Verified 90-minute score: only the standard {"ft": [h, a]} shape counts."""
    if not isinstance(score, dict):
        return None
    goals = score.get("ft")
    if (
        isinstance(goals, list)
        and len(goals) == 2
        and all(type(value) is int and value >= 0 for value in goals)
        and not any(key in score for key in ("et", "aet", "pen", "p"))
    ):
        return goals
    return None


def load_dataset(directory: Path = DATA_DIRECTORY):
    manifest = json.loads((directory / "manifest.json").read_text())
    raw = (directory / manifest.get("file", "epl-2024-25.json")).read_bytes()
    if hashlib.sha256(raw).hexdigest() != manifest["sha256"]:
        raise DomainError("El dataset no coincide con el SHA-256 verificado", 422)
    data = json.loads(raw)
    teams = {g[side] for g in data["matches"] for side in ("team1", "team2")}
    if (
        len(data["matches"]) != manifest["expected_matches"]
        or len(teams) != manifest["expected_teams"]
        or teams != set(manifest["team_keys"])
    ):
        raise DomainError("Dataset incompleto o correspondencias de equipos sin revisar", 422)
    identities = [(g["team1"], g["team2"]) for g in data["matches"]]
    if len(set(identities)) != len(identities):
        raise DomainError("Encuentro local/visitante duplicado en la temporada histórica", 422)
    counts = Counter(team for pair in identities for team in pair)
    if set(counts.values()) != {2 * (manifest["expected_teams"] - 1)}:
        raise DomainError("Calendario histórico inconsistente para esta temporada", 422)
    verified = 0
    for row in data["matches"]:
        datetime.strptime(row["date"], "%Y-%m-%d")
        if _ft(row.get("score")) is not None:
            verified += 1
        elif not manifest.get("partial"):
            raise DomainError("Marcador reglamentario incompleto o liquidación no admitida", 422)
    if verified != manifest.get("expected_results", manifest["expected_matches"]):
        raise DomainError("El número de resultados verificables no coincide con el manifiesto", 422)
    return manifest, data


def import_dataset(store: Store, directory: Path = DATA_DIRECTORY) -> dict:
    manifest, data = load_dataset(directory)
    observed_at = datetime.fromisoformat(manifest["acquired_at"])
    if observed_at.tzinfo is None or observed_at > datetime.now(UTC):
        raise DomainError("Fecha de observación del dataset inválida", 422)
    competition = Competition(
        id=store.canonical_id("openfootball", "competition", manifest["competition_key"]),
        name=manifest.get("competition_name", "Premier League"),
        country=manifest.get("country", "England"),
        season=manifest["season"],
        demo=False,
        coverage={
            "fixtures": {"statistics_fixtures": False, "lineups": False},
            "injuries": False,
            "dataset": {
                k: manifest[k]
                for k in (
                    "dataset_id",
                    "license",
                    "source_url",
                    "source_commit",
                    "sha256",
                    "time_note",
                )
            }
            | ({"partial": manifest["partial_note"]} if manifest.get("partial") else {}),
        },
    )
    # Reviewed cross-provider identities declared in the manifest (never by name).
    for name, link in manifest.get("verified_links", {}).items():
        entity = store.linked_entity(link["provider"], "team", link["external_id"])
        if entity is None:
            raise DomainError(f"Vínculo declarado sin identidad existente: {name}", 422)
        store.bind_external_id("openfootball", "team", manifest["team_keys"][name], entity)
    short = manifest.get("short_names", {})
    teams = {
        name: Team(
            id=store.canonical_id("openfootball", "team", key),
            name=name,
            short_name=short.get(name)
            or "".join(part[0] for part in name.removesuffix(" FC").split())[:3].upper(),
        )
        for name, key in manifest["team_keys"].items()
    }
    run_id = store.start_sync("import-openfootball")
    count = skipped = 0
    try:
        for row in data["matches"]:
            goals = _ft(row.get("score"))
            if goals is None:
                # Partial dataset: a missing or non-standard score is never filled in.
                skipped += 1
                continue
            home, away = teams[row["team1"]], teams[row["team2"]]
            key = f"{manifest['competition_key']}:{manifest['season']}:{manifest['team_keys'][row['team1']]}:{manifest['team_keys'][row['team2']]}"
            h, a = goals
            store.save_game(
                Game(
                    id=store.canonical_id("openfootball", "game", key),
                    competition=competition,
                    home=home,
                    away=away,
                    starts_at=datetime.fromisoformat(row["date"] + "T12:00:00+00:00"),
                    time_precision="date",
                    status=Status.finished,
                    home_score=h,
                    away_score=a,
                    regulation_home=h,
                    regulation_away=a,
                    finished_at=observed_at,
                    source=Source(
                        id=f"openfootball:{manifest['dataset_id']}:{key}",
                        name="OpenFootball · historial CC0",
                        url=manifest["source_url"],
                        updated_at=observed_at,
                        demo=False,
                    ),
                )
            )
            count += 1
        store.finish_sync(run_id, count)
    except Exception:
        store.finish_sync(
            run_id, count, "Importación histórica fallida; revisar dataset local y configuración."
        )
        raise
    return {
        "kind": "import-openfootball",
        "processed": count,
        "skipped_without_verified_result": skipped,
        "teams": len(teams),
        "competition_id": str(competition.id),
        "season": competition.season,
        "source": manifest["source_url"],
        "sha256": manifest["sha256"],
        "observed_at": observed_at.isoformat(),
        "demo": False,
        "historical_only": True,
        "time_precision": "date",
    }


def main():
    parser = argparse.ArgumentParser(
        description="Importar explícitamente un dataset OpenFootball CC0 fijado y revisado"
    )
    parser.add_argument(
        "--dataset", help="Carpeta revisada bajo data/openfootball (p. ej. tr-2025-26)"
    )
    args = parser.parse_args()
    settings = get_settings()
    if settings.demo:
        raise SystemExit(
            "La importación histórica requiere DATA_PROVIDER_MODE=live; no convierte demo en real."
        )
    engine, sessions = make_database(settings.database_url)
    try:
        directory = dataset_directory(args.dataset)
        print(json.dumps(import_dataset(Store(sessions), directory), indent=2, ensure_ascii=False))
    except DomainError as exc:
        print(json.dumps({"error": {"code": exc.code, "message": exc.message}}))
        raise SystemExit(1) from None
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
