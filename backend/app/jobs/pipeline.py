"""One-shot pipeline for an external scheduler; never runs inside ASGI workers."""

import asyncio
from datetime import datetime, timedelta

from app.core.config import get_settings
from app.db.session import make_database
from app.jobs.runner import run_job
from app.providers.api_football import APIFootball
from app.repositories.store import Store
from app.services.sports import SportsService


async def main():
    settings = get_settings()
    engine, sessions = make_database(settings.database_url)
    service = SportsService(Store(sessions), settings)
    provider = APIFootball(settings, service.store)
    today = datetime.now(service.zone).date()
    try:
        await run_job("league", service, provider)
        for offset in (-1, 0, 1, 2, 3):
            await run_job("fixtures", service, provider, today + timedelta(days=offset))
        await run_job("predictions", service, provider)
        await run_job("evaluate", service, provider)
    finally:
        await provider.close()
        engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
