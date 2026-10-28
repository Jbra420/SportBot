"""Provider-shaped fixtures only: these tests do not validate real account access."""

from datetime import UTC, date, datetime

import httpx
import pytest
from sqlalchemy import func, select

from app.core.config import Settings
from app.core.errors import DomainError
from app.db.models import ExternalID
from app.db.session import make_database
from app.jobs.runner import run_job
from app.providers.api_football import APIFootball
from app.repositories.store import Store
from app.services.sports import SportsService


@pytest.fixture
def live_service(tmp_path):
    settings = Settings(
        app_env="test",
        data_provider_mode="live",
        api_football_key="test-only",
        external_services_enabled=True,
        database_url=f"sqlite:///{tmp_path}/isolated.db",
        football_league_id=39,
        football_season=2024,
    )
    engine, sessions = make_database(settings.database_url)
    yield SportsService(Store(sessions), settings)
    engine.dispose()


async def test_one_league_ingests_same_identities_and_preserves_observation(
    live_service, raw_fixture
):
    calls = []
    raw_fixture["league"]["season"] = 2024
    raw_fixture["fixture"]["date"] = "2024-10-20T20:00:00+00:00"
    raw_fixture["fixture"]["status"]["short"] = "PEN"
    raw_fixture["goals"] = {"home": 3, "away": 2}
    raw_fixture["score"]["fulltime"] = {"home": 1, "away": 1}

    def handler(request):
        calls.append(request.url)
        if request.url.path == "/status":
            response = {
                "account": {"email": "private@example.invalid"},
                "subscription": {"active": True, "plan": "test-fixture"},
                "requests": {"current": 1, "limit_day": 100},
            }
        elif request.url.path == "/leagues":
            assert request.url.params["id"] == "39" and request.url.params["season"] == "2024"
            response = [
                {
                    "league": {"id": 39, "name": "Provider fixture, not live data"},
                    "country": {"name": "England"},
                    "seasons": [{"year": 2024, "coverage": {"injuries": False}}],
                }
            ]
        elif request.url.path == "/teams":
            response = [{"team": t} for t in raw_fixture["teams"].values()]
        elif request.url.path == "/fixtures":
            assert request.url.params["league"] == "39"
            response = [raw_fixture]
        else:
            pytest.fail(f"Unexpected external call {request.url.path}")
        return httpx.Response(200, json={"response": response})

    provider = APIFootball(
        live_service.settings, live_service.store, transport=httpx.MockTransport(handler)
    )
    try:
        first = await run_job("league", live_service, provider)
        game = live_service.store.games(False)[0]
        assert first["fixtures"] == 1 and first["teams"] == 2
        assert "account" not in first["account"] and "private@" not in str(first)
        assert game.regulation_home == game.regulation_away == 1 and game.home_score == 3
        assert game.finished_at.date() == datetime.now(UTC).date()
        await run_job("league", live_service, provider)
        assert len(live_service.store.games(False)) == 1
        assert live_service.store.games(False)[0].finished_at == game.finished_at
        assert live_service.store.games(True) == []
        with live_service.store.sessions() as db:
            assert db.scalar(select(func.count()).select_from(ExternalID)) == 4
        assert [url.path for url in calls].count("/status") == 2
        assert [url.path for url in calls].count("/fixtures") == 1
    finally:
        await provider.close()


async def test_live_jobs_do_not_hide_missing_credentials(live_service):
    settings = live_service.settings.model_copy(
        update={"api_football_key": Settings(api_football_key="").api_football_key}
    )
    svc = SportsService(live_service.store, settings)
    provider = APIFootball(settings, svc.store)
    try:
        with pytest.raises(DomainError, match="no configurada"):
            await run_job("league", svc, provider)
        assert svc.store.games(True) == svc.store.games(False) == []
        assert svc.store.sync_status()[0]["status"] == "failed"
    finally:
        await provider.close()


async def test_daily_queries_use_one_league_and_local_timezone(live_service):
    paths = []

    def handler(request):
        paths.append(request.url)
        return httpx.Response(200, json={"response": []})

    provider = APIFootball(
        live_service.settings, live_service.store, transport=httpx.MockTransport(handler)
    )
    try:
        assert await provider.games_by_date(date(2026, 10, 27)) == []
        assert dict(paths[0].params) == {
            "date": "2026-10-27",
            "timezone": "America/Guayaquil",
            "league": "39",
            "season": "2024",
        }
        with pytest.raises(DomainError, match="sin cobertura"):
            await provider.coverage(39, 2024)
    finally:
        await provider.close()
