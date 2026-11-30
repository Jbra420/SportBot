"""Gemini gateway: mocked transport only; never the real API or quota."""

import json
from datetime import UTC, datetime

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import BaseModel

from app.ai.gemini import GeminiError, GeminiGateway, next_reset, quota_day
from app.core.config import Settings
from app.db.session import make_database
from app.main import create_app
from app.repositories.store import Store


class NoWait:
    async def acquire(self, limit, sleep):
        return None


class Reading(BaseModel):
    summary: str
    points: list[str]


def ok_body(data, tokens=(40, 12)):
    return {
        "candidates": [
            {"content": {"parts": [{"text": json.dumps(data)}]}, "finishReason": "STOP"}
        ],
        "usageMetadata": {
            "promptTokenCount": tokens[0],
            "candidatesTokenCount": tokens[1],
            "totalTokenCount": sum(tokens),
        },
        "modelVersion": "gemini-3.5-flash-lite",
    }


@pytest.fixture
def setup(tmp_path):
    settings = Settings(
        _env_file=None,
        app_env="test",
        database_url=f"sqlite:///{tmp_path}/ai.db",
        gemini_enabled=True,
        gemini_api_key="test-key",
        gemini_daily_requests=3,
    )
    engine, sessions = make_database(settings.database_url)
    yield settings, Store(sessions)
    engine.dispose()


def gateway(settings, store, responses, seen):
    queue = list(responses)

    def handler(request: httpx.Request):
        assert request.headers["x-goog-api-key"] == "test-key"
        assert "key=" not in str(request.url)
        seen.append(json.loads(request.content))
        status, body = queue.pop(0)
        return httpx.Response(status, json=body)

    async def no_sleep(seconds):
        return None

    return GeminiGateway(
        settings, store, transport=httpx.MockTransport(handler), sleep=no_sleep, window=NoWait()
    )


async def generate(gw, prompt="datos"):
    return await gw.generate(purpose="test", system="sistema", prompt=prompt, output=Reading)


def test_quota_day_follows_pacific_midnight():
    late_utc = datetime(2026, 12, 1, 7, 30, tzinfo=UTC)  # 23:30 Pacific, Nov 30
    assert quota_day(late_utc) == "2026-11-30"
    assert next_reset(late_utc) == datetime(2026, 12, 1, 8, 0, tzinfo=UTC)


async def test_disabled_gateway_never_calls(setup):
    settings, store = setup
    settings.gemini_enabled = False
    seen = []
    with pytest.raises(GeminiError) as exc:
        await generate(gateway(settings, store, [], seen))
    assert exc.value.status_code == 503 and seen == []


async def test_json_schema_request_validation_cache_and_usage(setup):
    settings, store = setup
    seen = []
    gw = gateway(settings, store, [(200, ok_body({"summary": "s", "points": ["a"]}))], seen)
    first = await generate(gw)
    assert first.data.points == ["a"] and not first.from_cache
    config = seen[0]["generationConfig"]
    assert config["responseMimeType"] == "application/json"
    assert config["responseJsonSchema"]["required"] == ["summary", "points"]
    assert "thinkingConfig" not in config
    assert seen[0]["systemInstruction"]["parts"][0]["text"] == "sistema"

    again = await generate(gw)
    assert again.from_cache and len(seen) == 1
    usage = gw.usage()
    assert usage["requests_used"] == 1 and usage["tokens_used"] == 52


async def test_invalid_json_and_truncation_are_rejected(setup):
    settings, store = setup
    seen = []
    truncated = ok_body({"summary": "s", "points": []})
    truncated["candidates"][0]["finishReason"] = "MAX_TOKENS"
    gw = gateway(settings, store, [(200, ok_body({"summary": "solo"})), (200, truncated)], seen)
    with pytest.raises(GeminiError, match="esquema"):
        await generate(gw, "uno")
    with pytest.raises(GeminiError, match="MAX_TOKENS"):
        await generate(gw, "dos")


async def test_local_daily_cap_blocks_before_network(setup):
    settings, store = setup
    settings.gemini_daily_requests = 1
    seen = []
    gw = gateway(settings, store, [(200, ok_body({"summary": "s", "points": []}))], seen)
    await generate(gw, "uno")
    with pytest.raises(GeminiError, match="Tope diario local"):
        await generate(gw, "dos")
    assert len(seen) == 1


async def test_remote_daily_exhaustion_stops_until_reset(setup):
    settings, store = setup
    seen = []
    exhausted = {
        "error": {
            "code": 429,
            "status": "RESOURCE_EXHAUSTED",
            "details": [{"quotaId": "GenerateRequestsPerDayPerProjectPerModel-FreeTier"}],
        }
    }
    gw = gateway(settings, store, [(429, exhausted)], seen)
    with pytest.raises(GeminiError, match="cuota diaria"):
        await generate(gw, "uno")
    with pytest.raises(GeminiError, match="cuota diaria"):
        await generate(gw, "dos")
    assert len(seen) == 1 and gw.usage()["remote_exhausted"]


async def test_per_minute_limit_retries_once_with_server_delay(setup):
    settings, store = setup
    seen = []
    minute = {
        "error": {
            "code": 429,
            "status": "RESOURCE_EXHAUSTED",
            "details": [{"@type": "type.googleapis.com/google.rpc.RetryInfo", "retryDelay": "3s"}],
        }
    }
    gw = gateway(
        settings, store, [(429, minute), (200, ok_body({"summary": "s", "points": []}))], seen
    )
    result = await generate(gw)
    assert result.data.summary == "s" and len(seen) == 2
    assert gw.usage()["requests_used"] == 2


async def test_bad_model_and_key_errors_are_clear(setup):
    settings, store = setup
    seen = []
    gw = gateway(settings, store, [(404, {}), (403, {})], seen)
    with pytest.raises(GeminiError, match="GEMINI_MODEL"):
        await generate(gw, "uno")
    with pytest.raises(GeminiError, match="clave"):
        await generate(gw, "dos")


def test_status_endpoint_reports_quota_without_network(setup, monkeypatch):
    settings, store = setup

    def deny(*args, **kwargs):
        raise AssertionError("No real network in tests")

    monkeypatch.setattr(httpx.AsyncClient, "send", deny)
    store.reserve_budget(f"gemini:requests:{quota_day()}", 2, 10)
    with TestClient(create_app(settings)) as api:
        body = api.get("/api/v1/ai/status").json()
    assert body["available"] is True
    assert (body["requests_used"], body["requests_limit"]) == (2, 3)
    assert body["model"] == "gemini-3.5-flash-lite"


async def test_free_tier_unavailable_is_explained(setup):
    settings, store = setup
    seen = []
    body = {
        "error": {
            "code": 403,
            "status": "PERMISSION_DENIED",
            "message": "The Gemini API free tier is not available for this project.",
        }
    }
    gw = gateway(settings, store, [(403, body)], seen)
    with pytest.raises(GeminiError, match="plan gratuito") as exc:
        await generate(gw)
    assert exc.value.code == "gemini_access"
