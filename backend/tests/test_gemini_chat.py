"""Gemini assistant: mocked transport only, real CC0 history, isolated SQLite."""

import json

import httpx
import pytest
from fastapi.testclient import TestClient

from app.ai.gemini import GeminiGateway, quota_day
from app.ai.gemini_chat import respond_gemini, run_tool
from app.core.config import Settings
from app.core.errors import DomainError
from app.db.session import make_database
from app.jobs.import_openfootball import import_dataset
from app.main import create_app
from app.repositories.store import Store
from app.schemas.chat import ChatInput, LocalQuery
from app.services.sports import SportsService


class NoWait:
    async def acquire(self, limit, sleep):
        return None


@pytest.fixture
def svc(tmp_path):
    settings = Settings(
        _env_file=None,
        app_env="test",
        database_url=f"sqlite:///{tmp_path}/chat.db",
        data_provider_mode="live",
        assistant_mode="gemini",
        gemini_enabled=True,
        gemini_api_key="test-key",
    )
    engine, sessions = make_database(settings.database_url)
    store = Store(sessions)
    import_dataset(store)
    yield SportsService(store, settings)
    engine.dispose()


def turn(parts, finish="STOP"):
    return {
        "candidates": [{"content": {"role": "model", "parts": parts}, "finishReason": finish}],
        "usageMetadata": {"totalTokenCount": 500},
        "modelVersion": "gemini-3.5-flash-lite",
    }


def gateway(svc, turns, seen):
    queue = list(turns)

    def handler(request):
        seen.append(json.loads(request.content))
        return httpx.Response(200, json=queue.pop(0))

    return GeminiGateway(
        svc.settings, svc.store, transport=httpx.MockTransport(handler), window=NoWait()
    )


CALL = {
    "functionCall": {
        "id": "call-1",
        "name": "get_matchup_analysis",
        "args": {"home_team": "Liverpool", "away_team": "Arsenal"},
    },
    "thoughtSignature": "firma-opaca",
}


async def test_function_call_round_trip_keeps_signature_and_groups_sources(svc):
    seen = []
    answer = turn([{"text": "Liverpool sumó 3 victorias en sus últimos 5."}])
    out = await respond_gemini(
        ChatInput(message="Compara Liverpool y Arsenal"),
        svc,
        gateway=gateway(svc, [turn([CALL]), answer], seen),
    )
    assert out.mode == "gemini" and out.tool_calls == 1
    assert out.message.startswith("Liverpool sumó")
    assert [s.name for s in out.sources] == ["OpenFootball · historial CC0"]

    first, second = seen
    names = {d["name"] for d in first["tools"][0]["functionDeclarations"]}
    assert {"get_matchup_analysis", "find_teams"} <= names
    assert not names & {"analyze_selection_risk", "analyze_accumulator"}
    model_turn, response_turn = second["contents"][-2:]
    assert model_turn["parts"][0]["thoughtSignature"] == "firma-opaca"
    function_response = response_turn["parts"][0]["functionResponse"]
    assert function_response["id"] == "call-1"
    facts = function_response["response"]["result"]
    assert facts["equipo_local_elegido"]["equipo"] == "Liverpool FC"
    assert "sources" not in facts and facts["fuentes"] == ["OpenFootball · historial CC0"]

    follow = await respond_gemini(
        ChatInput(message="¿Y Arsenal?", thread_id=out.thread_id),
        svc,
        gateway=gateway(svc, [turn([{"text": "Arsenal no perdió."}])], seen),
    )
    history = seen[-1]["contents"]
    assert [c["role"] for c in history] == ["user", "model", "user"]
    assert follow.thread_id == out.thread_id


async def test_last_round_disables_tools_to_force_an_answer(svc):
    svc.settings.chat_max_tool_calls = 2
    seen = []
    out = await respond_gemini(
        ChatInput(message="Compara"),
        svc,
        gateway=gateway(svc, [turn([CALL]), turn([{"text": "Resumen final."}])], seen),
    )
    assert "toolConfig" not in seen[0]
    assert seen[1]["toolConfig"] == {"functionCallingConfig": {"mode": "NONE"}}
    assert out.message == "Resumen final."


async def test_fallback_to_local_when_disabled_or_out_of_quota(svc):
    svc.settings.gemini_enabled = False
    out = await respond_gemini(ChatInput(message="¿Qué competiciones hay?"), svc)
    assert out.mode == "local" and out.message.startswith("IA no disponible ahora")

    svc.settings.gemini_enabled = True
    svc.settings.gemini_daily_requests = 1
    svc.store.reserve_budget(f"gemini:requests:{quota_day()}", 1, 1)
    seen = []
    out = await respond_gemini(
        ChatInput(message="¿Qué competiciones hay?"), svc, gateway=gateway(svc, [], seen)
    )
    assert out.mode == "local" and "Tope diario local" in out.message and seen == []


async def test_guided_local_queries_never_spend_ai_quota(svc):
    seen = []
    out = await respond_gemini(
        ChatInput(message="Método", local_query=LocalQuery(action="method")),
        svc,
        gateway=gateway(svc, [], seen),
    )
    assert out.mode == "local" and seen == []


def test_team_names_resolve_or_explain_ambiguity(svc):
    result, sources = run_tool(
        "get_matchup_analysis", {"home_team": "Manchester United", "away_team": "Arsenal"}, svc
    )
    assert result["equipo_local_elegido"]["equipo"] == "Manchester United FC" and sources
    with pytest.raises(DomainError, match="ambiguo"):
        run_tool("get_matchup_analysis", {"home_team": "Manchester", "away_team": "Arsenal"}, svc)
    with pytest.raises(DomainError, match="no permitida"):
        run_tool("analyze_accumulator", {}, svc)


def test_health_reports_gemini_assistant(svc, monkeypatch):
    def deny(*args, **kwargs):
        raise AssertionError("No real network in tests")

    monkeypatch.setattr(httpx.AsyncClient, "send", deny)
    with TestClient(create_app(svc.settings)) as api:
        assistant = api.get("/api/v1/health").json()["assistant"]
    assert assistant == {"mode": "gemini", "available": True}
