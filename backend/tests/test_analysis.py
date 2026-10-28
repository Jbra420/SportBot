"""Observed sports analysis and the pinned real CC0 historical import."""

import hashlib
import json
import shutil
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient

from app.ai.tools import execute
from app.core.config import Settings
from app.core.errors import DomainError
from app.db.session import make_database
from app.jobs.import_openfootball import DATA_DIRECTORY, import_dataset, load_dataset
from app.main import create_app
from app.predictions.evaluation import temporal_backtest
from app.predictions.football.poisson import predict
from app.repositories.store import Store
from app.schemas.domain import Competition, DetailBlock, Game, Source, Status, Team
from app.services.analysis import analyze_competition
from app.services.risk import analyze_risk
from app.services.sports import SportsService


@pytest.fixture
def isolated(tmp_path):
    settings = Settings(
        _env_file=None,
        app_env="test",
        data_provider_mode="live",
        api_football_key="",
        openai_api_key="",
        admin_token="",
        database_url=f"sqlite:///{tmp_path}/analysis.db",
    )
    engine, sessions = make_database(settings.database_url)
    yield SportsService(Store(sessions), settings)
    engine.dispose()


def sample_games(svc):
    now = datetime.now(UTC)
    competition = Competition(
        id=uuid4(), name="Test league", country="Test", season=2024, demo=False
    )
    a, b = Team(id=uuid4(), name="A", short_name="A"), Team(id=uuid4(), name="B", short_name="B")
    source = Source(
        id="api-football:test",
        name="Explicit test fixture",
        updated_at=now - timedelta(days=10),
        demo=False,
    )
    first = Game(
        id=uuid4(),
        competition=competition,
        home=a,
        away=b,
        starts_at=now - timedelta(days=12),
        status="finished",
        home_score=5,
        away_score=3,
        regulation_home=2,
        regulation_away=0,
        finished_at=now - timedelta(days=11),
        source=source,
    )
    second = first.model_copy(
        deep=True,
        update={
            "id": uuid4(),
            "home": b,
            "away": a,
            "starts_at": now - timedelta(days=8),
            "finished_at": now - timedelta(days=7),
            "home_score": 1,
            "away_score": 1,
            "regulation_home": 1,
            "regulation_away": 1,
        },
    )
    future = first.model_copy(
        deep=True,
        update={
            "id": uuid4(),
            "starts_at": now + timedelta(days=1),
            "status": Status.scheduled,
            "home_score": None,
            "away_score": None,
            "regulation_home": None,
            "regulation_away": None,
            "finished_at": None,
        },
    )
    for game in (first, second, future):
        svc.store.save_game(game)
    return first, second, future


def test_observed_arithmetic_venue_and_form_window(isolated):
    first, _, _ = sample_games(isolated)
    report = analyze_competition(isolated, first.competition.id, window=1)
    team = next(t for t in report.teams if t.team.id == first.home.id)
    assert (team.overall.played, team.overall.wins, team.overall.draws, team.overall.losses) == (
        2,
        1,
        1,
        0,
    )
    assert (team.overall.goals_for, team.overall.goals_against) == (3, 1)
    assert team.overall.goals_for_per_game == 1.5
    assert team.overall.clean_sheets == 1 and team.overall.scored_games == 2
    assert len(team.overall.form) == 1 and team.overall.form[0].venue == "away"
    assert team.home.goals_for == 2 and team.away.goals_against == 1
    assert report.goals_per_game == 2 and report.counts.scheduled_future == 1
    assert isolated.store.history(False) == []  # Descriptive reads publish nothing.


def test_missing_results_are_not_zero_and_coverage_is_separate(isolated):
    first, second, _ = sample_games(isolated)
    for game in (first, second):
        game.regulation_home = None
        isolated.store.save_game(game)
    block = DetailBlock(items=[], available=True, source=first.source)
    isolated.store.save_detail(first.id, "injuries", block)
    report = analyze_competition(isolated, first.competition.id)
    assert report.counts.missing_regulation == 2 and report.counts.usable_results == 0
    assert report.goals_per_game is None and report.teams[0].overall.goals_for_per_game is None
    coverage = next(c for c in report.coverage if c.kind == "injuries")
    assert coverage.provider_support is None and coverage.synced_games == 1
    assert coverage.games_with_records == 0


def test_pre_match_context_excludes_target_later_events_and_late_observations(isolated):
    first, second, _ = sample_games(isolated)
    report = analyze_competition(isolated, first.competition.id, context_game=second)
    assert report.context_game_id == second.id and report.counts.usable_results == 1
    first.source.updated_at = second.starts_at + timedelta(seconds=1)
    isolated.store.save_game(first)
    report = analyze_competition(isolated, first.competition.id, context_game=second)
    assert report.counts.usable_results == 0 and report.counts.unavailable_observations == 1
    assert report.status == "stored_data"  # The future schedule was already observed, not a result.
    assert all(t.overall.played == 0 for t in report.teams)


def test_season_snapshots_and_catalog_search_remain_scoped(isolated):
    first, _, _ = sample_games(isolated)
    newer = first.model_copy(deep=True)
    newer.id, newer.competition.season = uuid4(), 2025
    newer.competition.coverage = {"injuries": True}
    isolated.store.save_game(newer)
    report = analyze_competition(isolated, first.competition.id, 2024)
    assert report.competition.season == 2024 and report.available_seasons == [2025, 2024]
    assert report.counts.games == 3 and report.coverage[1].provider_support is None
    assert isolated.store.query_competitions(False, search="Test league Test")[1] == 1
    assert isolated.store.query_competitions(False, search="%")[1] == 0
    with pytest.raises(DomainError, match="Temporada"):
        analyze_competition(isolated, first.competition.id, 2023)
    with pytest.raises(DomainError):
        isolated.store.competition(first.competition.id, True)


def test_competition_routes_calendar_filters_pagination_and_read_only(isolated):
    first, second, future = sample_games(isolated)
    with TestClient(create_app(isolated.settings)) as client:
        base = f"/api/v1/competitions/{first.competition.id}"
        assert client.get(base + "/analysis").json()["counts"]["usable_results"] == 2
        upcoming = client.get(base + "/games").json()
        assert upcoming["total"] == 1 and upcoming["items"][0]["id"] == str(future.id)
        page = client.get(base + f"/games?period=finished&team={first.home.id}&page_size=1").json()
        assert page["total"] == 2 and page["items"][0]["id"] == str(second.id)
        assert client.get(base + "/games?period=finished&page_size=1&page=2").json()["items"][0][
            "id"
        ] == str(first.id)
        assert client.get(base + "/games?team=" + str(uuid4())).json()["total"] == 0
        assert client.get(base + "/analysis?window=0").status_code == 422
        assert client.get(base + "/analysis?season=2023").status_code == 404
        assert client.get(f"/api/v1/games/{second.id}/analysis").json()["context_game_id"] == str(
            second.id
        )
    assert isolated.store.history(False) == []


def test_real_historical_import_is_idempotent_and_honest(isolated):
    result = import_dataset(isolated.store)
    games = isolated.store.games(False)
    assert result["processed"] == len(games) == 380 and result["teams"] == 20
    assert not result["demo"] and result["historical_only"]
    assert isolated.store.games(True) == []
    assert all(g.time_precision == "date" and g.external_id is None for g in games)
    assert all(g.source.updated_at == g.finished_at and g.finished_at.year == 2026 for g in games)
    snapshots = {g.id: g.model_dump(mode="json") for g in games}
    import_dataset(isolated.store)
    assert {g.id: g.model_dump(mode="json") for g in isolated.store.games(False)} == snapshots
    report = analyze_competition(isolated, UUID(result["competition_id"]))
    assert report.status == "historical" and report.counts.usable_results == 380
    assert len(report.teams) == 20 and all(t.overall.played == 38 for t in report.teams)
    assert all(t.home.played == t.away.played == 19 for t in report.teams)
    assert report.competition.coverage["dataset"]["license"] == "CC0-1.0"
    assert report.sources[0].name == "OpenFootball · historial CC0"
    args = {
        "competition_id": str(report.competition.id),
        "team_ids": [str(t.team.id) for t in report.teams[:2]],
        "window": 10,
    }
    tool = execute("get_competition_analysis", args, isolated)
    assert len(tool["available_teams"]) == 20 and len(tool["teams"]) == 2
    assert len(json.dumps(tool, ensure_ascii=False).encode()) < 16000
    assert not predict(games[0], games).available
    assert not analyze_risk(isolated, games[0].id, "home").available
    assert temporal_backtest(games)["observations"] == 0
    context = analyze_competition(isolated, games[0].competition.id, context_game=games[-1])
    assert (
        context.counts.usable_results == 0
    )  # Today’s acquisition never becomes past availability.


def test_import_preserves_existing_demo_and_published_runs(isolated, service, upcoming):
    demo = service.store.games(True)[0]
    isolated.store.save_game(demo)
    isolated.store.save_game(upcoming)
    forecast = isolated.store.save_prediction(predict(upcoming, service.store.games(True)))
    before = forecast.model_dump(mode="json")
    import_dataset(isolated.store)
    assert isolated.store.game(demo.id, True).model_dump() == demo.model_dump()
    assert isolated.store.history(True)[0].model_dump(mode="json") == before
    assert len(isolated.store.games(False)) == 380


def test_tampered_dataset_rejected_before_any_writes(isolated, tmp_path):
    directory = tmp_path / "tampered"
    shutil.copytree(DATA_DIRECTORY, directory)
    path = directory / "epl-2024-25.json"
    path.write_bytes(path.read_bytes() + b" ")
    with pytest.raises(DomainError, match="SHA-256"):
        import_dataset(isolated.store, directory)
    assert isolated.store.games(False) == [] and isolated.store.sync_status() == []


def test_extra_time_cannot_be_assumed_regulation(tmp_path):
    directory = tmp_path / "extra"
    shutil.copytree(DATA_DIRECTORY, directory)
    path = directory / "epl-2024-25.json"
    raw = json.loads(path.read_text())
    raw["matches"][0]["score"]["et"] = [2, 1]
    encoded = json.dumps(raw).encode()
    path.write_bytes(encoded)
    manifest = json.loads((directory / "manifest.json").read_text())
    manifest["sha256"] = hashlib.sha256(encoded).hexdigest()
    (directory / "manifest.json").write_text(json.dumps(manifest))
    with pytest.raises(DomainError, match="reglamentario"):
        load_dataset(directory)
