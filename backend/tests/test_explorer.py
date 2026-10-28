from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import Settings
from app.core.errors import DomainError
from app.db.session import make_database
from app.main import create_app
from app.repositories.store import Store
from app.schemas.domain import Competition, Game, Source, Team
from app.schemas.explorer import ExplorerFilters
from app.services.explorer import explore_competition
from app.services.sports import SportsService


@pytest.fixture
def explorer_service(tmp_path):
    settings = Settings(
        _env_file=None,
        app_env="test",
        data_provider_mode="live",
        database_url=f"sqlite:///{tmp_path}/explorer.db",
    )
    engine, sessions = make_database(settings.database_url)
    service = SportsService(Store(sessions), settings)
    competition = Competition(
        id=uuid4(), name="Explicit test league", country="Test", season=2024, demo=False
    )
    a, b = (
        Team(id=uuid4(), name="Test A", short_name="A"),
        Team(id=uuid4(), name="Test B", short_name="B"),
    )
    now = datetime.now(UTC)
    for i in range(15):
        home = i % 2 == 0
        gf, ga = i % 4, i % 2
        game = Game(
            id=uuid4(),
            competition=competition,
            home=a if home else b,
            away=b if home else a,
            starts_at=now - timedelta(days=20 - i),
            status="finished",
            time_precision="date",
            regulation_home=gf if home else ga,
            regulation_away=ga if home else gf,
            home_score=(gf if home else ga) + 2,
            away_score=ga if home else gf,
            finished_at=now - timedelta(days=19 - i),
            source=Source(
                id=f"test:fixture:{i}",
                name="Explicit test fixture",
                updated_at=now - timedelta(days=1),
                demo=False,
            ),
        )
        service.store.save_game(game)
    yield service, competition, a, b
    engine.dispose()


def test_metric_window_statistics_and_season_are_distinct(explorer_service):
    svc, c, a, _ = explorer_service
    report = explore_competition(svc, c.id, ExplorerFilters(team=a.id, sample="last5"))
    p = report.primary
    assert [point.value for point in p.points] == [2, 4, 0, 2, 2]
    assert p.n == p.selected_games == 5 and p.mean == p.median == 2
    assert (p.minimum, p.maximum, p.above_count, p.below_count) == (0, 4, 1, 4)
    assert p.observed_above_rate == 0.2
    assert p.performance.played == 5 and p.season_performance.played == 15
    assert all(point.time_precision == "date" for point in p.points)
    assert svc.store.history(False) == [] and report.kind == "observed_performance"


def test_missing_scores_are_excluded_after_window_not_backfilled(explorer_service):
    svc, c, a, _ = explorer_service
    latest = svc.store.competition_games(c.id, 2024, False)[-1]
    latest.regulation_home = None
    svc.store.save_game(latest)
    p = explore_competition(svc, c.id, ExplorerFilters(team=a.id, sample="last5")).primary
    assert p.selected_games == 5 and p.n == 4 and p.excluded_games == 1
    assert [point.value for point in p.points] == [2, 4, 0, 2]
    assert p.excluded[0].game_id == latest.id
    assert p.excluded[0].reason == "Marcador de 90 minutos ausente"


def test_venue_metric_comparison_and_short_samples(explorer_service):
    svc, c, a, b = explorer_service
    r = explore_competition(
        svc,
        c.id,
        ExplorerFilters(
            team=a.id,
            compare_team=b.id,
            venue="home",
            compare_venue="away",
            sample="last20",
            metric="goals_for",
            threshold=1.5,
        ),
    )
    assert r.primary.n == r.comparison.n == 8 and r.primary.requested_size == 20
    assert all(p.value == p.goals_for for p in r.primary.points)
    assert all(p.value == p.goals_for for p in r.comparison.points)
    assert all(p.venue == "away" for p in r.comparison.points)
    assert r.primary.mean != r.comparison.mean


def test_unverified_finalization_is_not_zero(explorer_service):
    svc, c, a, _ = explorer_service
    for game in svc.store.competition_games(c.id, 2024, False):
        game.finished_at = None
        svc.store.save_game(game)
    p = explore_competition(svc, c.id, ExplorerFilters(team=a.id, sample="season")).primary
    assert p.n == 0 and p.selected_games == p.excluded_games == 15
    assert p.mean is p.median is p.minimum is p.maximum is p.observed_above_rate is None
    assert p.above_count == p.below_count == 0


def test_future_observations_and_other_seasons_do_not_leak(explorer_service):
    svc, c, a, _ = explorer_service
    game = svc.store.competition_games(c.id, 2024, False)[-1]
    game.source.updated_at = datetime.now(UTC) + timedelta(days=2)
    svc.store.save_game(game)
    r = explore_competition(svc, c.id, ExplorerFilters(team=a.id, sample="season"))
    assert r.primary.n == 14 and r.primary.unavailable_observations == 1
    assert all(p.game_id != game.id for p in r.primary.points)
    with pytest.raises(DomainError):
        explore_competition(svc, c.id, ExplorerFilters(team=a.id, season=2023))
    demo = SportsService(svc.store, svc.settings.model_copy(update={"data_provider_mode": "demo"}))
    with pytest.raises(DomainError):
        explore_competition(demo, c.id, ExplorerFilters(team=a.id))


def test_http_validation_and_read_only_contract(explorer_service):
    svc, c, a, _ = explorer_service
    with TestClient(create_app(svc.settings)) as client:
        base = f"/api/v1/competitions/{c.id}/explorer?team={a.id}"
        result = client.get(base + "&sample=last5&threshold=1.5")
        assert result.status_code == 200 and result.json()["primary"]["n"] == 5
        for query in (
            "&threshold=nan",
            "&threshold=2",
            "&threshold=inf",
            "&sample=last30",
            "&metric=shots",
            "&season=1999",
        ):
            assert client.get(base + query).status_code == 422
        assert client.get(base + f"&compare_team={a.id}").status_code == 422
        assert client.get(base + f"&compare_team={uuid4()}").status_code == 404
    assert svc.store.history(False) == []


@pytest.mark.parametrize("line", [0, 1, 2, float("nan"), float("inf"), -0.5, 10.5])
def test_only_supported_half_unit_thresholds(line):
    with pytest.raises(ValidationError):
        ExplorerFilters(team=uuid4(), threshold=line)
