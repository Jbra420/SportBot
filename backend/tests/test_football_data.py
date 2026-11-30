"""football-data.org refresh: mocked transport only, isolated SQLite, real CC0 import."""

from datetime import UTC, datetime, timedelta

import httpx
import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.errors import DomainError
from app.db.session import make_database
from app.jobs.import_openfootball import import_dataset
from app.jobs.link_football_data import propose
from app.main import create_app
from app.providers.football_data import PROVIDER, FootballData, scores
from app.repositories.store import Store
from app.schemas.matchup import MatchupInput
from app.services.matchup import _known_teams, analyze_matchup
from app.services.refresh import normalize, refresh_matchup
from app.services.sports import SportsService

NOW = datetime.now(UTC).replace(microsecond=0)


class NoWait:
    async def acquire(self, sleep):
        return None


def iso(moment: datetime) -> str:
    return moment.strftime("%Y-%m-%dT%H:%M:%SZ")


def match(identity, home, away, when, status="FINISHED", ft=(1, 0), **score):
    return {
        "id": identity,
        "utcDate": iso(when),
        "status": status,
        "lastUpdated": iso(min(when + timedelta(hours=3), NOW)),
        "area": {"name": "England"},
        "competition": {"id": 2021, "name": "Premier League", "code": "PL"},
        "season": {"startDate": f"{when.year if when.month >= 7 else when.year - 1}-08-15"},
        "homeTeam": home,
        "awayTeam": away,
        "score": {
            "duration": score.pop("duration", "REGULAR"),
            "fullTime": {"home": ft[0], "away": ft[1]} if status == "FINISHED" else {},
            **score,
        },
    }


LIV = {
    "id": 64,
    "name": "Liverpool FC",
    "tla": "LIV",
    "crest": "https://crests.football-data.org/64.png",
}
ARS = {"id": 57, "name": "Arsenal FC", "tla": "ARS"}
CRY = {"id": 354, "name": "Crystal Palace FC", "tla": "CRY"}
BRE = {"id": 402, "name": "Brentford FC", "tla": "BRE"}
SUN = {"id": 71, "name": "Sunderland AFC", "tla": "SUN", "crest": "https://evil.example/x.png"}


@pytest.fixture
def setup(tmp_path, monkeypatch):
    settings = Settings(
        _env_file=None,
        app_env="test",
        database_url=f"sqlite:///{tmp_path}/fd.db",
        data_provider_mode="live",
        external_services_enabled=False,
        football_data_enabled=True,
        football_data_token="test-token",
        football_data_daily_budget=10,
    )
    engine, sessions = make_database(settings.database_url)
    store = Store(sessions)
    import_dataset(store)
    svc = SportsService(store, settings)
    teams = {t.name: t for t in _known_teams(store.team_games(False)).values()}
    yield svc, teams
    engine.dispose()


def link(svc, teams, node):
    svc.store.bind_external_id(PROVIDER, "team", str(node["id"]), teams[node["name"]].id)


def transport(routes, calls):
    def handler(request: httpx.Request):
        calls.append(request.url.path)
        assert request.headers["X-Auth-Token"] == "test-token"
        for prefix, body in routes.items():
            if request.url.path.endswith(prefix):
                return httpx.Response(200, json=body)
        return httpx.Response(404, json={"error": "not found"})

    return httpx.MockTransport(handler)


def client_for(svc, routes, calls):
    return FootballData(
        svc.settings, svc.store, transport=transport(routes, calls), window=NoWait()
    )


def test_scores_keep_ninety_minutes_and_never_invent():
    shootout = {
        "status": "FINISHED",
        "score": {
            "duration": "PENALTY_SHOOTOUT",
            "fullTime": {"homeTeam": 7, "awayTeam": 6},
            "regularTime": {"homeTeam": 1, "awayTeam": 1},
            "extraTime": {"homeTeam": 0, "awayTeam": 0},
            "penalties": {"homeTeam": 6, "awayTeam": 5},
        },
    }
    assert scores(shootout) == ((1, 1), (1, 1))
    assert scores({"status": "FINISHED", "score": {"fullTime": {"home": 2, "away": 0}}}) == (
        (2, 0),
        (2, 0),
    )
    missing = {"status": "FINISHED", "score": {"duration": "EXTRA_TIME", "fullTime": {}}}
    assert scores(missing) == ((None, None), (None, None))
    awarded = {"status": "AWARDED", "score": {"fullTime": {"home": 3, "away": 0}}}
    assert scores(awarded)[1] == (None, None)


def test_normalize_does_not_merge_different_clubs():
    assert normalize("Brighton & Hove Albion FC") == normalize("Brighton and Hove Albion")
    assert normalize("Manchester United FC") != normalize("Manchester City FC")
    assert normalize("Fenerbahçe SK") == normalize("Fenerbahce")
    assert normalize("Beşiktaş") == normalize("Besiktas")
    assert normalize("İstanbul Başakşehir") == normalize("istanbul basaksehir")


def test_disabled_provider_is_explicit(setup, tmp_path):
    svc, teams = setup
    svc.settings.football_data_enabled = False
    selection = MatchupInput(home_team=teams["Liverpool FC"].id, away_team=teams["Arsenal FC"].id)
    with pytest.raises(DomainError) as exc:
        import asyncio

        asyncio.run(refresh_matchup(svc, selection))
    assert exc.value.status_code == 503
    assert "FOOTBALL_DATA_ENABLED" in exc.value.message


def test_link_proposals_require_unique_exact_names(setup):
    svc, teams = setup
    link(svc, teams, ARS)
    result = propose(svc.store, [LIV, ARS, SUN, {"id": 66, "name": "Manchester United"}])
    assert [p["catalog"] for p in result["proposals"]] == ["Liverpool FC", "Manchester United FC"]
    assert [u["football_data"] for u in result["unmatched"]] == ["Sunderland AFC"]
    assert result["already_linked"][0]["football_data"] == "Arsenal FC"


async def test_refresh_ingests_recent_form_h2h_and_reuses_cache(setup):
    svc, teams = setup
    for node in (LIV, ARS, CRY):
        link(svc, teams, node)
    recent = NOW - timedelta(days=3)
    routes = {
        "/teams/64/matches": {
            "matches": [
                match(9001, LIV, SUN, recent, ft=(3, 1)),
                # Unlinked rival that exists in the catalog: skipped, never merged by name.
                match(9002, BRE, LIV, recent - timedelta(days=7), ft=(0, 2)),
                # Same game as the CC0 history: linked, not duplicated.
                match(9003, LIV, CRY, datetime(2025, 5, 25, 15, tzinfo=UTC), ft=(1, 1)),
                match(9100, LIV, ARS, NOW + timedelta(days=10), status="TIMED"),
            ]
        },
        "/teams/57/matches": {
            "matches": [
                match(
                    9004,
                    ARS,
                    SUN,
                    recent - timedelta(days=1),
                    ft=(5, 4),
                    duration="PENALTY_SHOOTOUT",
                    regularTime={"home": 1, "away": 1},
                    extraTime={"home": 0, "away": 0},
                    penalties={"home": 4, "away": 3},
                ),
                match(9100, LIV, ARS, NOW + timedelta(days=10), status="TIMED"),
            ]
        },
        "/matches/9100/head2head": {
            "matches": [match(9005, ARS, LIV, NOW - timedelta(days=60), ft=(2, 2))]
        },
    }
    calls: list[str] = []
    selection = MatchupInput(home_team=teams["Liverpool FC"].id, away_team=teams["Arsenal FC"].id)
    report = await refresh_matchup(svc, selection, client_for(svc, routes, calls))

    assert report.requests_used == 3
    home, away = report.teams
    assert (home.status, home.games_saved, home.already_stored) == ("updated", 2, 1)
    assert any("Brentford" in reason for reason in home.skipped)
    assert away.games_saved == 2
    assert report.head_to_head.status == "updated"
    assert report.head_to_head.games_saved == 1

    stored = {g.external_id: g for g in svc.store.team_games(False) if g.external_id}
    assert stored[9004].regulation_home == 1 and stored[9004].home_score == 1
    assert stored[9100].status == "scheduled" and stored[9100].time_precision == "exact"
    assert 9002 not in stored and 9003 not in stored
    palace = [
        g
        for g in svc.store.team_games(False, [teams["Crystal Palace FC"].id])
        if g.starts_at.date() == datetime(2025, 5, 25).date()
    ]
    assert len(palace) == 1 and palace[0].source.name.startswith("OpenFootball")

    assert stored[9001].home.crest == "https://crests.football-data.org/64.png"
    assert stored[9001].away.crest is None  # only the provider CDN is accepted
    analysis = analyze_matchup(svc, selection)
    assert analysis.home.team.crest == "https://crests.football-data.org/64.png"
    history = [
        g
        for g in svc.store.team_games(False, [teams["Liverpool FC"].id])
        if g.source.name.startswith("OpenFootball")
    ]
    liverpool = [g.home if g.home.name == "Liverpool FC" else g.away for g in history]
    assert {t.crest for t in liverpool} == {"https://crests.football-data.org/64.png"}
    assert analysis.home.recent.games[0].external_id == 9001
    assert any(g.external_id == 9005 for g in analysis.head_to_head.games)
    assert any(g.external_id == 9100 for g in analysis.scheduled_meetings)

    calls.clear()
    again = await refresh_matchup(svc, selection, client_for(svc, routes, calls))
    assert calls == [] and again.requests_used == 0
    assert {t.status for t in again.teams} == {"cached"}


async def test_unlinked_team_and_budget_are_reported(setup):
    svc, teams = setup
    link(svc, teams, LIV)
    svc.settings.football_data_daily_budget = 1
    selection = MatchupInput(home_team=teams["Liverpool FC"].id, away_team=teams["Arsenal FC"].id)
    calls: list[str] = []
    routes = {"/teams/64/matches": {"matches": []}}
    report = await refresh_matchup(svc, selection, client_for(svc, routes, calls))
    assert report.teams[0].status == "updated"
    assert report.teams[1].status == "unlinked"
    assert report.head_to_head.status == "skipped"

    link(svc, teams, ARS)
    over = await refresh_matchup(svc, selection, client_for(svc, routes, calls))
    assert over.teams[1].status == "error" and "agotado" in over.teams[1].message


def test_status_endpoint_and_refresh_route(setup, monkeypatch):
    svc, teams = setup

    def deny(*args, **kwargs):
        raise AssertionError("No real network in tests")

    monkeypatch.setattr(httpx.AsyncClient, "send", deny)
    with TestClient(create_app(svc.settings)) as api:
        status = api.get("/api/v1/providers/football-data").json()
        assert status["available"] is True and status["linked_teams"] == 0
        response = api.post(
            "/api/v1/matchups/refresh",
            json={
                "home_team": str(teams["Liverpool FC"].id),
                "away_team": str(teams["Arsenal FC"].id),
            },
        )
        body = response.json()
        assert response.status_code == 200
        assert {t["status"] for t in body["teams"]} == {"unlinked"}


def test_linking_stores_only_provider_crests(setup):
    svc, teams = setup
    link(svc, teams, ARS)
    assert svc.store.set_team_crest(
        str(teams["Arsenal FC"].id), "https://crests.football-data.org/57.png"
    )
    assert not svc.store.set_team_crest("00000000-0000-4000-8000-000000000000", "x")
    games = svc.store.team_games(False, [teams["Arsenal FC"].id])
    arsenal = {(g.home if g.home.name == "Arsenal FC" else g.away).crest for g in games}
    assert arsenal == {"https://crests.football-data.org/57.png"}


def test_import_team_picks_one_unambiguous_team():
    from app.jobs.import_team import pick

    teams = [
        {"id": 610, "name": "Galatasaray SK"},
        {"id": 65, "name": "Manchester City FC"},
        {"id": 66, "name": "Manchester United FC"},
    ]
    assert pick(teams, "galatasaray")["id"] == 610
    assert pick(teams, "Manchester City")["id"] == 65
    with pytest.raises(DomainError, match="un solo equipo"):
        pick(teams, "Manchester")
    with pytest.raises(DomainError, match="ninguno"):
        pick(teams, "Besiktas")
