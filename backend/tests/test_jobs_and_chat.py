from types import SimpleNamespace
from uuid import uuid4

import pytest

from app.ai.chat import respond
from app.ai.tools import TOOL_MODELS, execute
from app.core.config import Settings
from app.core.errors import DomainError
from app.jobs.runner import run_job
from app.providers.api_football import APIFootball
from app.schemas.chat import ChatInput
from app.schemas.domain import Status
from app.services.sports import SportsService


async def test_idempotent_prediction_job_and_sync_logs(service):
    p = APIFootball(service.settings, service.store)
    await run_job("predictions", service, p)
    count = len(service.store.history(True))
    await run_job("predictions", service, p)
    assert len(service.store.history(True)) == count
    assert service.store.sync_status()[0]["status"] == "success"
    await p.close()


def test_all_tools_are_registered_and_read_only(service, upcoming):
    assert len(TOOL_MODELS) == 14
    assert execute("get_game_details", {"game_id": str(upcoming.id)}, service)["id"] == str(
        upcoming.id
    )
    assert "snapshot" not in execute("get_game_predictions", {"game_id": str(upcoming.id)}, service)
    assert execute("get_today_games", {}, service)["demo"] is True
    with pytest.raises(DomainError):
        execute("delete_game", {}, service)


async def test_responses_function_call_round_trip_with_mock(service):
    svc = SportsService(
        service.store,
        Settings(
            app_env="test",
            data_provider_mode="demo",
            openai_api_key="mock-key",
            assistant_mode="openai",
            external_services_enabled=True,
            openai_model="account-configured-model",
            chat_daily_token_budget=1000000,
            chat_requests_per_hour=1000,
        ),
    )

    class Item:
        type = "function_call"
        name = "get_today_games"
        arguments = "{}"
        call_id = "call-1"

        def model_dump(self, **kwargs):
            return {
                "type": self.type,
                "name": self.name,
                "arguments": self.arguments,
                "call_id": self.call_id,
            }

    class Client:
        def __init__(self):
            self.calls = []
            self.responses = self

        async def create(self, **kwargs):
            self.calls.append(kwargs)
            return (
                SimpleNamespace(output=[Item()], output_text="")
                if len(self.calls) == 1
                else SimpleNamespace(
                    output=[], output_text="Son partidos ficticios de demostración, según SportBot."
                )
            )

    client = Client()
    result = await respond(
        ChatInput(message="¿Qué partidos hay hoy?"),
        svc,
        owner="mock-" + str(uuid4()),
        client=client,
    )
    assert len(client.calls) == 2 and result.tool_calls == 1
    assert result.sources and all(source.demo for source in result.sources)
    assert client.calls[0]["model"] == "account-configured-model"
    assert client.calls[0]["store"] is False
    assert any(m.get("type") == "function_call_output" for m in client.calls[1]["input"])


async def test_chat_thread_cannot_be_read_by_another_owner(service):
    svc = SportsService(
        service.store,
        Settings(
            app_env="test",
            data_provider_mode="demo",
            openai_api_key="mock-key",
            assistant_mode="openai",
            external_services_enabled=True,
            openai_model="test",
            chat_requests_per_hour=100,
        ),
    )
    with pytest.raises(DomainError, match="Conversación no encontrada"):
        await respond(ChatInput(message="Hola", thread_id=uuid4()), svc, owner="another-owner")


async def test_settlement_keeps_original_forecast_and_is_idempotent(service, upcoming):
    from datetime import UTC, datetime, timedelta

    from app.predictions.football.poisson import predict

    kickoff = datetime.now(UTC) - timedelta(days=2)
    game = upcoming.model_copy(
        update={
            "id": uuid4(),
            "starts_at": kickoff,
            "status": Status.finished,
            "regulation_home": 2,
            "regulation_away": 1,
            "home_score": 2,
            "away_score": 1,
            "finished_at": kickoff + timedelta(hours=2),
        }
    )
    service.store.save_game(game)
    prediction = predict(game, service.store.games(True), cutoff=kickoff)
    assert prediction.available
    # Controlled test fixture: never used by the application to backdate publication.
    prediction.created_at = kickoff - timedelta(hours=1)
    published = service.store.save_prediction(prediction)
    original = published.model_dump(mode="json")
    provider = APIFootball(service.settings, service.store)
    try:
        await run_job("evaluate", service, provider)
        first = service.store.result(published.id)
        assert first["outcome"] == 0 and first["markets"]["home"] is True
        await run_job("evaluate", service, provider)
        assert service.store.result(published.id) == first
        stored = next(p for p in service.store.history(True) if p.id == published.id)
        assert stored.model_dump(mode="json") == original
    finally:
        await provider.close()
