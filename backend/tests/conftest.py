import asyncio
from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.db.session import make_database
from app.main import create_app
from app.repositories.store import Store
from app.services.sports import SportsService


@pytest.fixture(scope="session")
def service(tmp_path_factory):
    directory = tmp_path_factory.mktemp("sportbot")
    settings = Settings(
        _env_file=None,  # never depend on the developer's backend/.env
        app_env="test",
        data_provider_mode="demo",
        database_url=f"sqlite:///{directory}/test.db",
        api_football_key="",
        openai_api_key="",
        admin_token="",
    )
    engine, sessions = make_database(settings.database_url)
    svc = SportsService(Store(sessions), settings)
    asyncio.run(svc.initialize_demo())
    yield svc
    engine.dispose()


@pytest.fixture(scope="session")
def client(service):
    with TestClient(create_app(service.settings)) as client:
        yield client


@pytest.fixture
def upcoming(service):
    return next(
        g
        for g in service.store.games(True)
        if g.starts_at > datetime.now(service.zone) and g.status == "scheduled"
    )


@pytest.fixture
def raw_fixture():
    return {
        "fixture": {
            "id": 991,
            "date": "2026-10-27T23:00:00+00:00",
            "status": {"short": "NS", "elapsed": None},
            "venue": {"name": None},
        },
        "league": {"id": 39, "name": "Provider Test League", "country": "England", "season": 2026},
        "teams": {"home": {"id": 1, "name": "Provider A"}, "away": {"id": 2, "name": "Provider B"}},
        "goals": {"home": None, "away": None},
        "score": {"fulltime": {"home": None, "away": None}},
    }
