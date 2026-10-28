from datetime import datetime
from uuid import uuid4

from pydantic import SecretStr


def test_health_and_openapi(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["demo"] is True
    assert client.get("/docs").status_code == 200
    assert "/api/v1/chat" in client.get("/openapi.json").json()["paths"]


def test_date_filters_search_and_pagination(client, service):
    today = datetime.now(service.zone).date().isoformat()
    response = client.get(f"/api/v1/games?date={today}&page_size=2")
    data = response.json()
    assert response.status_code == 200 and len(data["items"]) == 2 and data["total"] == 8
    competition = data["items"][0]["competition"]["id"]
    filtered = client.get(f"/api/v1/games?date={today}&competition={competition}").json()
    assert filtered["total"] == 4
    assert all(g["competition"]["id"] == competition for g in filtered["items"])
    assert client.get("/api/v1/games?search=nonexistent-team").json()["total"] == 0
    assert client.get("/api/v1/games?sport=basketball").json()["items"] == []


def test_invalid_queries(client):
    for path in (
        "/games?page=0",
        "/games?page_size=101",
        "/games?date=bad",
        "/games/not-a-uuid",
        "/games?status=oops",
    ):
        response = client.get("/api/v1" + path)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "validation_error"
    assert client.get(f"/api/v1/games/{uuid4()}").status_code == 404


def test_game_subresources(client, upcoming):
    for suffix in ("", "/statistics", "/form", "/injuries", "/lineups", "/predictions"):
        assert client.get(f"/api/v1/games/{upcoming.id}{suffix}").status_code == 200
    injuries = client.get(f"/api/v1/games/{upcoming.id}/injuries").json()
    assert injuries["available"] is False and injuries["items"] == []
    assert injuries["source"]["demo"] is True


def test_local_chat_available_and_admin_protected(client):
    response = client.post("/api/v1/chat", json={"message": "Hola"})
    assert response.status_code == 200 and response.json()["mode"] == "local"
    assert "no es un modelo generativo" in response.json()["message"]
    assert client.post("/api/v1/admin/sync", json={"kind": "fixtures"}).status_code == 401
    assert (
        client.post(
            "/api/v1/admin/sync",
            headers={"Authorization": "Bearer wrong"},
            json={"kind": "fixtures"},
        ).status_code
        == 401
    )


def test_cors_and_origin_guard(client):
    response = client.options(
        "/api/v1/games",
        headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "GET"},
    )
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"
    denied = client.options(
        "/api/v1/games",
        headers={"Origin": "https://untrusted.example", "Access-Control-Request-Method": "GET"},
    )
    assert "access-control-allow-origin" not in denied.headers
    assert (
        client.post(
            "/api/v1/chat", headers={"Origin": "https://untrusted.example"}, json={"message": "Hi"}
        ).status_code
        == 403
    )


def test_accumulator_http_validation(client):
    response = client.post("/api/v1/accumulators/analyze", json={"selections": [], "stake": 0})
    assert response.status_code == 422


def test_no_external_secrets_returned(client):
    for path in ("/health", "/sync/status", "/competitions", "/predictions/history"):
        body = client.get("/api/v1" + path).text.lower()
        assert "service_role_key" not in body and "api_football_key" not in body


def test_valid_admin_token_can_run_job(service):
    from fastapi.testclient import TestClient

    from app.main import create_app

    settings = service.settings.model_copy(update={"admin_token": SecretStr("test-only-token")})
    with TestClient(create_app(settings)) as admin_client:
        response = admin_client.post(
            "/api/v1/admin/sync",
            headers={"Authorization": "Bearer test-only-token"},
            json={"kind": "predictions"},
        )
        assert response.status_code == 200 and response.json()["kind"] == "predictions"
