import argparse
import asyncio
import json
from datetime import UTC, date, datetime, timedelta

from app.core.config import get_settings
from app.core.errors import DomainError
from app.db.session import make_database
from app.predictions.evaluation import temporal_backtest
from app.predictions.football.poisson import predict
from app.providers.api_football import APIFootball
from app.repositories.store import Store
from app.schemas.domain import DetailBlock, Status
from app.services.sports import SportsService

KINDS = [
    "league",
    "catalog",
    "fixtures",
    "history",
    "results",
    "statistics",
    "injuries",
    "lineups",
    "predictions",
    "evaluate",
    "backtest",
]


async def run_job(
    kind: str,
    service: SportsService,
    provider: APIFootball,
    day: date | None = None,
    league: int | None = None,
    season: int | None = None,
):
    store = service.store
    day = day or datetime.now(service.zone).date()
    run_id, count = store.start_sync(kind), 0
    report = {}
    try:
        if kind not in KINDS:
            raise DomainError("Trabajo desconocido", 422)
        if service.settings.demo:
            await service.initialize_demo()
        elif kind in {"catalog", "league"}:
            league = league or service.settings.football_league_id
            season = season or service.settings.football_season
            if kind == "league":
                report["account"] = await provider.account_status()
                if report["account"]["active"] is not True:
                    raise DomainError("Suscripción API-Football no activa o sin verificar", 422)
                report["coverage"] = await provider.coverage(league, season)
                teams = await provider.teams(league, season)
                if not teams:
                    raise DomainError("No hay equipos para la liga/temporada solicitada", 422)
                for row in teams:
                    team = provider.normalize_team(row["team"])
                    store.save_entity(str(team.id), "team", team.model_dump(mode="json"))
                games = await provider.historical_games(league, season)
                for game in games:
                    if game.competition.external_id != league or game.competition.season != season:
                        raise DomainError(
                            "El proveedor devolvió partidos fuera de la liga/temporada", 502
                        )
                    _save_observed_game(service, game)
                    count += 1
                report.update(
                    league=league,
                    season=season,
                    teams=len(teams),
                    fixtures=len(games),
                    observed_at=provider.observed_at.isoformat(),
                )
                if not games:
                    raise DomainError(
                        "Sin partidos disponibles; cobertura no equivale a datos", 422
                    )
            else:
                # Scope is deliberately one configured league, never the world catalog.
                await provider.coverage(league, season)
                count += 1
        elif kind in {"fixtures", "results", "history"}:
            if kind == "history":
                league = league or service.settings.football_league_id
                season = season or service.settings.football_season
                await provider.coverage(league, season)
                games = await provider.historical_games(league, season)
            else:
                games = await provider.games_by_date(day)
            for game in games:
                _save_observed_game(service, game)
                count += 1
        elif kind in {"statistics", "injuries", "lineups"}:
            games = service.games(day=day, page_size=10000).items
            for game in games:
                if not game.source.id.startswith("api-football:"):
                    continue
                rows = await provider.optional(game, kind)
                store.save_detail(
                    game.id,
                    kind,
                    DetailBlock(
                        items=rows,
                        available=bool(rows),
                        message=None
                        if rows
                        else "Cobertura no disponible o proveedor sin registros.",
                        source=game.source.model_copy(
                            update={
                                "id": f"{game.source.id}:{kind}",
                                "updated_at": provider.observed_at,
                            }
                        ),
                    ),
                )
                count += 1
        if kind == "predictions":
            games = store.games(service.settings.demo)
            for game in games:
                if game.status == Status.scheduled and datetime.now(
                    UTC
                ) < game.starts_at <= datetime.now(UTC) + timedelta(days=7):
                    store.save_prediction(predict(game, games))
                    count += 1
        elif kind == "evaluate":
            for p in store.history(service.settings.demo):
                game = service.game(p.game_id)
                if (
                    p.available
                    and p.created_at < game.starts_at
                    and game.status == Status.finished
                    and game.regulation_home is not None
                    and game.regulation_away is not None
                ):
                    h, a = game.regulation_home, game.regulation_away
                    outcome = 0 if h > a else 1 if h == a else 2
                    wins = {
                        "home": h > a,
                        "draw": h == a,
                        "away": h < a,
                        "1x": h >= a,
                        "x2": h <= a,
                        "12": h != a,
                        "over15": h + a > 1,
                        "over25": h + a > 2,
                        "under25": h + a < 3,
                        "btts_yes": h > 0 and a > 0,
                        "btts_no": h == 0 or a == 0,
                    }
                    store.save_result(
                        p.id,
                        {"outcome": outcome, "markets": wins, "home_score": h, "away_score": a},
                    )
                    count += 1
        store.finish_sync(run_id, count)
        result = {
            "id": run_id,
            "kind": kind,
            "processed": count,
            "demo": service.settings.demo,
            **report,
        }
        if kind == "backtest":
            result["evaluation"] = temporal_backtest(store.games(service.settings.demo))
        return result
    except Exception:
        # Persist a sanitized error; credentials never enter sync logs.
        store.finish_sync(
            run_id, count, "Sincronización fallida; consulta la consola local y la configuración."
        )
        raise


def _save_observed_game(service, game):
    # No invented historical availability. Retain first observed finalization on resync.
    try:
        previous = service.game(game.id)
        if previous.finished_at and game.status == Status.finished:
            game.finished_at = previous.finished_at
    except DomainError as exc:
        if exc.status_code != 404:
            raise
    service.store.save_game(game)


async def main():
    parser = argparse.ArgumentParser(description="SportBot: trabajos manuales idempotentes")
    parser.add_argument("kind", choices=KINDS)
    parser.add_argument("--date", type=date.fromisoformat)
    parser.add_argument("--league", type=int)
    parser.add_argument("--season", type=int)
    args = parser.parse_args()
    settings = get_settings()
    engine, sessions = make_database(settings.database_url)
    service = SportsService(Store(sessions), settings)
    provider = APIFootball(settings, service.store)
    try:
        print(
            json.dumps(
                await run_job(args.kind, service, provider, args.date, args.league, args.season),
                default=str,
                indent=2,
            )
        )
    except DomainError as exc:
        print(json.dumps({"error": {"code": exc.code, "message": exc.message}}))
        raise SystemExit(1) from None
    finally:
        await provider.close()
        engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
