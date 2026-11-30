"""AI matchup reading: mocked Gemini transport, real CC0 history, isolated SQLite."""

import json

import httpx
import pytest
from fastapi.testclient import TestClient

from app.ai.gemini import GeminiGateway
from app.core.config import Settings
from app.core.errors import DomainError
from app.db.session import make_database
from app.jobs.import_openfootball import import_dataset
from app.main import create_app
from app.repositories.store import Store
from app.schemas.matchup import MatchupInput
from app.services.matchup import _known_teams, analyze_matchup
from app.services.reading import build_facts, read_matchup
from app.services.sports import SportsService


class NoWait:
    async def acquire(self, limit, sleep):
        return None


@pytest.fixture
def setup(tmp_path):
    settings = Settings(
        _env_file=None,
        app_env="test",
        database_url=f"sqlite:///{tmp_path}/reading.db",
        data_provider_mode="live",
        gemini_enabled=True,
        gemini_api_key="test-key",
    )
    engine, sessions = make_database(settings.database_url)
    store = Store(sessions)
    import_dataset(store)
    svc = SportsService(store, settings)
    teams = {t.name: t for t in _known_teams(store.team_games(False)).values()}
    selection = MatchupInput(home_team=teams["Liverpool FC"].id, away_team=teams["Arsenal FC"].id)
    yield svc, selection
    engine.dispose()


def gemini(svc, reading: dict, seen: list):
    def handler(request):
        seen.append(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {"parts": [{"text": json.dumps(reading)}]},
                        "finishReason": "STOP",
                    }
                ],
                "usageMetadata": {
                    "promptTokenCount": 900,
                    "candidatesTokenCount": 200,
                    "totalTokenCount": 1100,
                },
                "modelVersion": "gemini-3.5-flash-lite",
            },
        )

    return GeminiGateway(
        svc.settings, svc.store, transport=httpx.MockTransport(handler), window=NoWait()
    )


def facts_for(svc, selection):
    return build_facts(analyze_matchup(svc, selection))


def test_facts_are_compact_public_and_referenced(setup):
    svc, selection = setup
    facts, ref_to_id = facts_for(svc, selection)
    assert facts["equipo_local_elegido"]["equipo"] == "Liverpool FC"
    assert facts["equipo_local_elegido"]["partidos"] == ["P1", "P2", "P3", "P4", "P5"]
    assert set(facts["partidos"]) == set(ref_to_id)
    assert facts["duelos_directos"]["jugados"] == 2
    text = json.dumps(facts)
    assert "source" not in text and "updated_at" not in text


async def test_valid_reading_is_verified_stored_and_reused(setup):
    svc, selection = setup
    facts, _ = facts_for(svc, selection)
    local = facts["equipo_local_elegido"]
    h2h = facts["duelos_directos"]["partidos"]
    reading = {
        "titular": "Liverpool llega con más goles a favor en su muestra reciente",
        "claves": [
            {
                "titulo": "Liverpool marca con frecuencia",
                "texto": f"Liverpool sumó {local['goles_a_favor']} goles a favor en "
                f"{local['jugados']} partidos.",
                "tipo": "goles",
                "refs": local["partidos"],
            },
            {
                "titulo": "Duelos directos igualados",
                "texto": "Los dos duelos directos almacenados terminaron 2-2.",
                "tipo": "duelos",
                "refs": h2h,
            },
            {
                "titulo": "Cifra inventada",
                "texto": "Liverpool tuvo 17 tiros a puerta.",
                "tipo": "contexto",
                "refs": ["P1"],
            },
            {
                "titulo": "Mejor apuesta",
                "texto": "Arsenal es favorito para ganar.",
                "tipo": "contexto",
                "refs": ["P6"],
            },
            {
                "titulo": "Sin respaldo",
                "texto": "Partido descrito sin cita válida.",
                "tipo": "forma",
                "refs": ["P99"],
            },
        ],
        "limitacion": "Muestra de 5 partidos de mayo de 2025.",
    }
    seen = []
    result = await read_matchup(svc, selection, gemini(svc, reading, seen))
    assert [k.title for k in result.keys] == [
        "Liverpool marca con frecuencia",
        "Duelos directos igualados",
    ]
    assert result.discarded == 3
    assert any("cifras" in r for r in result.discarded_reasons)
    assert any("apuestas" in r for r in result.discarded_reasons)
    assert any("inexistentes" in r for r in result.discarded_reasons)
    assert len(result.keys[1].game_ids) == 2 and not result.reused
    assert result.tokens.prompt == 900
    sent = seen[0]
    assert "apuestas" in sent["systemInstruction"]["parts"][0]["text"]
    assert "Liverpool FC" in sent["contents"][0]["parts"][0]["text"]

    again = await read_matchup(svc, selection, gemini(svc, reading, seen))
    assert again.reused and again.id == result.id and len(seen) == 1


async def test_reading_without_enough_verified_keys_is_rejected(setup):
    svc, selection = setup
    bad = {
        "titular": "Arsenal ganará seguro",
        "claves": [
            {"titulo": f"Clave {n}", "texto": "Hubo 99 goles.", "tipo": "goles", "refs": ["P1"]}
            for n in range(3)
        ],
        "limitacion": "",
    }
    with pytest.raises(DomainError) as exc:
        await read_matchup(svc, selection, gemini(svc, bad, []))
    assert exc.value.code == "reading_rejected"


def test_route_reports_disabled_gemini_without_network(setup, monkeypatch):
    svc, selection = setup
    svc.settings.gemini_enabled = False

    def deny(*args, **kwargs):
        raise AssertionError("No real network in tests")

    monkeypatch.setattr(httpx.AsyncClient, "send", deny)
    with TestClient(create_app(svc.settings)) as api:
        response = api.post("/api/v1/matchups/reading", json=selection.model_dump(mode="json"))
    assert response.status_code == 503
    assert "GEMINI_ENABLED" in response.json()["error"]["message"]
