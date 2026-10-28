"""Optional real PostgreSQL integration: requires an already migrated disposable DB.

SPORTBOT_TEST_DATABASE_URL must never point at production. Tests use savepoints or
read-only checks on the migrated dataset and do not drop databases/schemas.
"""

import os

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.exc import DatabaseError

URL = os.getenv("SPORTBOT_TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not URL, reason="PostgreSQL de prueba no configurado")


@pytest.fixture
def engine():
    engine = create_engine(URL)
    yield engine
    engine.dispose()


def test_all_domain_tables_and_rls(engine):
    required = {
        "sports",
        "countries",
        "competitions",
        "seasons",
        "teams",
        "players",
        "roster_memberships",
        "games",
        "game_team_statistics",
        "player_game_statistics",
        "player_availability",
        "game_lineups",
        "prediction_models",
        "prediction_runs",
        "prediction_markets",
        "prediction_sources",
        "prediction_results",
        "risk_assessments",
        "data_sources",
        "market_odds",
        "sync_runs",
        "chat_threads",
        "chat_messages",
    }
    with engine.connect() as conn:
        rows = conn.execute(
            text("SELECT tablename,rowsecurity FROM pg_tables WHERE schemaname='public'")
        )
        tables = dict(rows.all())
        assert required.issubset(tables)
        assert all(tables[table] for table in required)


def test_catalog_and_market_projections(engine):
    with engine.connect() as conn:
        assert conn.scalar(text("SELECT count(*) FROM games")) > 0
        assert conn.scalar(text("SELECT count(*) FROM teams")) == 16
        assert conn.scalar(text("SELECT count(*) FROM prediction_markets")) > 0
        assert conn.scalar(text("SELECT count(*) FROM prediction_runs WHERE model_id IS NULL")) == 0


def test_anon_cannot_read_or_write(engine):
    with engine.connect() as conn:
        for query in ("SELECT * FROM games", "DELETE FROM games", "SELECT * FROM risk_assessments"):
            with conn.begin_nested():
                with pytest.raises(DatabaseError, match="permission denied"):
                    conn.execute(text("SET LOCAL ROLE anon"))
                    conn.execute(text(query))
                # Roll back failed savepoint before attempting the next statement.
                conn.rollback()


def test_postgres_rejects_mutating_forecast(engine):
    with engine.connect() as conn, pytest.raises(DatabaseError, match="immutable"):
        conn.execute(text("UPDATE prediction_runs SET payload='{}'::json"))


def test_detail_projection_materializes_statistics(engine):
    import json
    from uuid import uuid4

    with engine.connect() as conn:
        transaction = conn.begin()
        try:
            game_id, team_id = conn.execute(text("SELECT id,home_id FROM games LIMIT 1")).one()
            conn.execute(
                text(
                    "INSERT INTO external_ids(id,provider,kind,external_id,entity_id) VALUES(:id,'demo','team','projection-test',:team)"
                ),
                {"id": uuid4(), "team": team_id},
            )
            payload = {
                "items": [
                    {
                        "team": {"id": "projection-test"},
                        "statistics": [{"type": "Shots on Goal", "value": 4}],
                    }
                ],
                "available": True,
            }
            conn.execute(
                text(
                    "INSERT INTO game_details(id,game_id,kind,payload) VALUES(:id,:game,'statistics',CAST(:payload AS json))"
                ),
                {"id": uuid4(), "game": game_id, "payload": json.dumps(payload)},
            )
            assert (
                conn.scalar(
                    text(
                        "SELECT statistics->0->>'value' FROM game_team_statistics WHERE game_id=:game"
                    ),
                    {"game": game_id},
                )
                == "4"
            )
        finally:
            transaction.rollback()


def test_postgres_risk_persistence_and_sql_queries(engine):
    from datetime import UTC, datetime
    from uuid import uuid4

    from sqlalchemy.orm import sessionmaker

    from app.core.config import Settings
    from app.predictions.football.poisson import predict
    from app.repositories.risk import get_report, save_reports
    from app.repositories.store import Store
    from app.services.risk import analyze_risk
    from app.services.sports import SportsService

    store = Store(sessionmaker(engine, expire_on_commit=False))
    service = SportsService(store, Settings(data_provider_mode="demo"))
    original = next(g for g in store.games(True) if g.starts_at > datetime.now(UTC))
    game = original.model_copy(update={"id": uuid4()})
    store.save_game(game)
    prediction = store.save_prediction(predict(game, store.games(True)))
    assert store.latest_prediction(game.id, True).id == prediction.id
    page = service.games(day=game.starts_at.astimezone(service.zone).date(), page_size=2)
    assert len(page.items) == 2 and page.total > 2
    assert service.games(search=game.home.name).total > 0
    report = analyze_risk(service, game.id, "home")
    assert report.available
    save_reports(store.sessions, [report])
    assert get_report(store.sessions, report.id, True) == report
    with engine.connect() as conn, pytest.raises(DatabaseError, match="immutable"):
        conn.execute(
            text("UPDATE risk_assessments SET payload='{}'::json WHERE id=:id"), {"id": report.id}
        )


def test_postgres_real_history_and_analysis_with_rollback(engine):
    from uuid import UUID

    from sqlalchemy.orm import sessionmaker

    from app.core.config import Settings
    from app.jobs.import_openfootball import import_dataset
    from app.repositories.store import Store
    from app.schemas.explorer import ExplorerFilters
    from app.schemas.matchup import MatchupInput
    from app.services.analysis import analyze_competition
    from app.services.explorer import explore_competition
    from app.services.matchup import analyze_matchup, matchup_teams
    from app.services.sports import SportsService

    # Every Store transaction joins a savepoint; all imported data rolls back.
    with engine.connect() as conn:
        outer = conn.begin()
        try:
            assert (
                conn.scalar(text("SELECT count(*) FROM data_sources WHERE code='openfootball'"))
                == 1
            )
            sessions = sessionmaker(
                bind=conn, expire_on_commit=False, join_transaction_mode="create_savepoint"
            )
            store = Store(sessions)
            svc = SportsService(
                store, Settings(_env_file=None, data_provider_mode="live", api_football_key="")
            )
            result = import_dataset(store)
            competition_id = UUID(result["competition_id"])
            analysis = analyze_competition(svc, competition_id)
            assert analysis.counts.usable_results == 380 and analysis.counts.teams == 20
            report = explore_competition(
                svc,
                competition_id,
                ExplorerFilters(
                    team=analysis.teams[0].team.id, sample="last5", venue="home", metric="goals_for"
                ),
            )
            assert report.primary.n == 5 and report.primary.season_performance.played == 19
            teams = matchup_teams(svc).items
            assert len(teams) == 20
            matchup = analyze_matchup(
                svc, MatchupInput(home_team=teams[0].id, away_team=teams[1].id)
            )
            assert matchup.home.recent.performance.played == 5
            assert matchup.away.overall.played == 38
            assert matchup.head_to_head.selected_games == 2
            assert store.query_competitions(False, search="Premier League England")[1] == 1
            assert store.query_competitions(False, search="%")[1] == 0
            games = svc.games(
                competition=competition_id, season=2024, team=analysis.teams[0].team.id, page_size=2
            )
            assert games.total == 38 and len(games.items) == 2
            assert (
                conn.scalar(text("SELECT count(*) FROM games WHERE provider='openfootball'")) == 380
            )
            assert len(store.games(True)) > 0
        finally:
            outer.rollback()
