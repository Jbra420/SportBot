"""Team-first analysis: real import plus explicit synthetic edge cases, isolated SQLite."""

from datetime import UTC, datetime, timedelta
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import text

from app.core.config import Settings
from app.core.errors import DomainError
from app.db.session import make_database
from app.jobs.import_openfootball import import_dataset
from app.main import create_app
from app.repositories.store import Store
from app.schemas.domain import Competition, DetailBlock, Game, Source, Team
from app.schemas.matchup import MatchupInput
from app.services.matchup import analyze_matchup, matchup_teams
from app.services.sports import SportsService


@pytest.fixture
def isolated_matchup(tmp_path, monkeypatch):
    def deny(*args, **kwargs):
        raise AssertionError("No external calls allowed in matchup analysis")

    monkeypatch.setattr(httpx.AsyncClient, "send", deny)
    settings = Settings(
        _env_file=None,
        app_env="test",
        database_url=f"sqlite:///{tmp_path}/matchup.db",
        external_services_enabled=False,
        data_provider_mode="live",
    )
    engine, sessions = make_database(settings.database_url)
    yield SportsService(Store(sessions), settings)
    engine.dispose()


@pytest.fixture
def fixture_history(isolated_matchup):
    svc = isolated_matchup
    now = datetime.now(UTC)
    a, b, c = [Team(id=uuid4(), name=f"Fixture {n}", short_name=n) for n in "ABC"]
    competition = Competition(
        id=uuid4(), name="Explicit test league", country="Test", season=2024, demo=False
    )
    source = Source(
        id="test:matchup",
        name="Synthetic test fixture",
        updated_at=now - timedelta(hours=1),
        demo=False,
    )
    games = []
    for home, away, days, gf, ga, season in (
        (a, b, 10, 2, 0, 2024),
        (b, a, 9, 1, 1, 2024),
        (a, c, 8, 0, 1, 2024),
        (c, b, 7, 2, 3, 2024),
        (c, a, 6, 0, 2, 2025),
        (b, c, 5, 0, 0, 2025),
        (a, c, 4, 1, 0, 2025),
        (c, b, 3, 1, 1, 2025),
        (c, a, 2, None, 0, 2025),
        (a, b, -1, None, None, 2025),
    ):
        finished = days > 0
        game = Game(
            id=uuid4(),
            competition=competition.model_copy(update={"season": season}),
            home=home,
            away=away,
            starts_at=now - timedelta(days=days),
            time_precision="date",
            status="finished" if finished else "scheduled",
            regulation_home=gf,
            regulation_away=ga,
            home_score=gf,
            away_score=ga,
            finished_at=now - timedelta(hours=2) if finished else None,
            source=source,
        )
        svc.store.save_game(game)
        games.append(game)
    return svc, a, b, c, games


def test_last_five_selects_before_excluding_missing_and_spans_seasons(fixture_history):
    svc, a, b, _, games = fixture_history
    report = analyze_matchup(svc, MatchupInput(home_team=a.id, away_team=b.id))
    recent = report.home.recent
    assert [g.id for g in recent.games] == [games[i].id for i in (8, 6, 4, 2, 1)]
    assert recent.selected_games == 5 and recent.performance.played == 4
    assert [e.game_id for e in recent.excluded] == [games[8].id]
    assert recent.performance.goals_for == 4 and recent.performance.goals_against == 2
    assert (recent.performance.wins, recent.performance.draws, recent.performance.losses) == (
        2,
        1,
        1,
    )
    assert report.home.overall.played == 5 and report.home.overall.goals_for == 6
    assert report.home.at_venue.played == 3
    assert {c.season for c in report.home.competitions} == {2024, 2025}
    assert report.away.recent.performance.played == 5


def test_head_to_head_both_venues_and_scheduled_meeting_kept_separate(fixture_history):
    svc, a, b, _, games = fixture_history
    games[0].home_score, games[0].away_score = 9, 6  # Extra-time/final is not regulation.
    svc.store.save_game(games[0])
    report = analyze_matchup(svc, MatchupInput(home_team=a.id, away_team=b.id))
    h = report.head_to_head
    assert [g.id for g in h.games] == [games[1].id, games[0].id]
    assert (h.performance.wins, h.performance.draws, h.performance.losses) == (1, 1, 0)
    assert h.performance.goals_for == 3 and h.performance.goals_against == 1
    assert [g.id for g in report.scheduled_meetings] == [games[-1].id]
    assert report.home.upcoming[0].id == games[-1].id
    reversed_report = analyze_matchup(svc, MatchupInput(home_team=b.id, away_team=a.id))
    assert reversed_report.head_to_head.performance.losses == 1
    assert reversed_report.home.at_venue.played == 2  # B hosted A (day 9) and C (day 5).


def test_no_direct_meetings_and_short_samples_are_explicit(fixture_history):
    svc, a, _, c, games = fixture_history
    d = Team(id=uuid4(), name="Fixture D", short_name="D")
    only = games[0].model_copy(deep=True, update={"id": uuid4(), "home": d, "away": c})
    svc.store.save_game(only)
    report = analyze_matchup(svc, MatchupInput(home_team=a.id, away_team=d.id))
    assert report.head_to_head.games == [] and report.head_to_head.performance.played == 0
    assert report.head_to_head.performance.goals_for_per_game is None
    assert report.away.recent.selected_games == report.away.recent.performance.played == 1
    assert report.scheduled_meetings == []


def test_future_observations_and_nonfootball_do_not_enter_analysis(fixture_history):
    svc, a, b, _, games = fixture_history
    games[6].source = games[6].source.model_copy(
        update={"updated_at": datetime.now(UTC) + timedelta(days=1)}
    )
    svc.store.save_game(games[6])
    d = Team(id=uuid4(), name="Basketball fixture", short_name="BF")
    basketball = games[0].model_copy(
        deep=True, update={"id": uuid4(), "sport": "basketball", "home": d}
    )
    svc.store.save_game(basketball)
    report = analyze_matchup(svc, MatchupInput(home_team=a.id, away_team=b.id))
    assert games[6].id not in {g.id for g in report.home.recent.games}
    assert d.id not in {t.id for t in matchup_teams(svc).items}
    assert report.home.overall.played == 4


def test_additional_coverage_counts_only_observed_available_records(fixture_history):
    svc, a, b, _, games = fixture_history
    valid = DetailBlock(
        available=True, items=[{"fixture": "explicit record"}], source=games[0].source
    )
    svc.store.save_detail(games[0].id, "statistics", valid)
    svc.store.save_detail(games[1].id, "injuries", valid.model_copy(update={"items": []}))
    svc.store.save_detail(
        games[2].id,
        "statistics",
        valid.model_copy(
            update={
                "source": valid.source.model_copy(
                    update={"updated_at": datetime.now(UTC) + timedelta(days=1)}
                )
            }
        ),
    )
    report = analyze_matchup(svc, MatchupInput(home_team=a.id, away_team=b.id))
    assert (
        report.coverage[0].home_games_with_records
        == report.coverage[0].away_games_with_records
        == 1
    )
    assert (
        report.coverage[1].home_games_with_records
        == report.coverage[1].away_games_with_records
        == 0
    )


def test_missing_verified_results_have_null_means_not_zero(fixture_history):
    svc, a, b, _, games = fixture_history
    for game in games:
        game.finished_at = None
        svc.store.save_game(game)
    report = analyze_matchup(svc, MatchupInput(home_team=a.id, away_team=b.id))
    assert report.home.recent.performance.played == 0
    assert report.home.recent.performance.goals_for_per_game is None
    assert len(report.home.recent.excluded) == 5


def test_mode_isolation_and_invalid_team_validation(fixture_history):
    svc, a, b, _, games = fixture_history
    with pytest.raises(ValidationError):
        MatchupInput(home_team=a.id, away_team=a.id)
    with pytest.raises(DomainError):
        analyze_matchup(svc, MatchupInput(home_team=a.id, away_team=uuid4()))
    demo = SportsService(svc.store, svc.settings.model_copy(update={"data_provider_mode": "demo"}))
    assert matchup_teams(demo).items == []
    with pytest.raises(DomainError):
        analyze_matchup(demo, MatchupInput(home_team=a.id, away_team=b.id))
    fake = games[0].model_copy(deep=True)
    fake.id = uuid4()
    fake.source.demo = fake.competition.demo = True
    fake.source.id = "demo:matchup"
    svc.store.save_game(fake)
    assert len(matchup_teams(demo).items) == 2
    assert (
        analyze_matchup(
            svc, MatchupInput(home_team=a.id, away_team=b.id)
        ).head_to_head.selected_games
        == 2
    )


def test_http_validation_and_no_database_writes(fixture_history):
    svc, a, b, _, _ = fixture_history

    def snapshot():
        with svc.store.sessions() as db:
            names = db.execute(
                text(
                    "select name from sqlite_master where type='table' and name not like 'sqlite_%'"
                )
            ).scalars()
            return {
                name: sorted(str(row) for row in db.execute(text(f'SELECT * FROM "{name}"')))
                for name in names
            }

    before = snapshot()
    with TestClient(create_app(svc.settings)) as client:
        assert len(client.get("/api/v1/matchups/teams").json()["items"]) == 3
        response = client.post(
            "/api/v1/matchups/analyze", json={"home_team": str(a.id), "away_team": str(b.id)}
        )
        assert response.status_code == 200 and not response.json()["demo"]
        for payload in (
            {},
            {"home_team": "bad", "away_team": str(b.id)},
            {"home_team": str(a.id), "away_team": str(a.id)},
        ):
            assert client.post("/api/v1/matchups/analyze", json=payload).status_code == 422
        assert (
            client.post(
                "/api/v1/matchups/analyze", json={"home_team": str(a.id), "away_team": str(uuid4())}
            ).status_code
            == 404
        )
    assert snapshot() == before


def test_real_cc0_history_has_two_direct_meetings_and_five_results_each(isolated_matchup):
    svc = isolated_matchup
    import_dataset(svc.store)
    catalog = matchup_teams(svc)
    assert len(catalog.items) == 20
    a = next(t for t in catalog.items if t.name == "Liverpool FC")
    b = next(t for t in catalog.items if t.name == "Arsenal FC")
    report = analyze_matchup(svc, MatchupInput(home_team=a.id, away_team=b.id))
    assert report.head_to_head.selected_games == report.head_to_head.performance.draws == 2
    assert report.home.recent.performance.played == report.away.recent.performance.played == 5
    assert report.home.overall.played == report.away.overall.played == 38
    assert all(g.time_precision == "date" for g in report.head_to_head.games)
    assert all(g.source.demo is False for g in report.home.recent.games)
    assert report.scheduled_meetings == [] and report.home.latest_result.starts_at.year == 2025
    assert svc.store.history(False) == []


def test_fixed_trends_use_valid_regulation_results_and_link_both_sides(fixture_history):
    svc, a, b, _, games = fixture_history
    # Neither a high final score nor the missing fifth result may change the indicators.
    games[6].home_score, games[6].away_score = 7, 4
    svc.store.save_game(games[6])
    report = analyze_matchup(svc, MatchupInput(home_team=a.id, away_team=b.id))
    trends = {t.key: t for t in report.home.recent.trends}
    assert list(trends) == ["over_1_5", "over_2_5", "both_score", "clean_sheet"]
    assert [(t.count, t.n, t.frequency) for t in trends.values()] == [
        (2, 4, 0.5),
        (0, 4, 0),
        (1, 4, 0.25),
        (2, 4, 0.5),
    ]
    assert trends["clean_sheet"].matching_game_ids == [games[6].id, games[4].id]
    assert trends["clean_sheet"].other_game_ids == [games[2].id, games[1].id]
    assert all(games[8].id not in t.matching_game_ids + t.other_game_ids for t in trends.values())
    assert "4 resultados válidos de 5" in report.summary[0].text
    assert set(report.summary[0].game_ids) == {games[i].id for i in (6, 4, 2, 1)}
    assert report.version == "1.1.0"


def test_empty_trends_abstain_while_observed_zero_is_a_real_result(fixture_history):
    svc, a, b, _, games = fixture_history
    report = analyze_matchup(svc, MatchupInput(home_team=a.id, away_team=b.id))
    b_clean = next(t for t in report.away.recent.trends if t.key == "clean_sheet")
    assert b_clean.matching_game_ids == [games[5].id]  # Verified 0:0 is a clean sheet.
    for game in games:
        game.finished_at = None
        svc.store.save_game(game)
    report = analyze_matchup(svc, MatchupInput(home_team=a.id, away_team=b.id))
    assert all(t.n == t.count == 0 and t.frequency is None for t in report.home.recent.trends)
    assert all(not t.matching_game_ids and not t.other_game_ids for t in report.home.recent.trends)
    assert report.summary[0].kind == "limitation" and report.summary[0].game_ids == []
    assert "sin resultados recientes utilizables" in report.summary[0].text


def test_clean_sheet_orientation_and_summary_evidence_do_not_merge_samples(fixture_history):
    svc, a, b, _, games = fixture_history
    report = analyze_matchup(svc, MatchupInput(home_team=a.id, away_team=b.id))
    reverse = analyze_matchup(svc, MatchupInput(home_team=b.id, away_team=a.id))
    assert next(t for t in report.head_to_head.trends if t.key == "clean_sheet").count == 1
    assert next(t for t in reverse.head_to_head.trends if t.key == "clean_sheet").count == 0
    assert set(report.summary[2].game_ids) == {games[0].id, games[1].id}
    assert report.summary[-1].kind == "limitation" and not report.summary[-1].game_ids
