import httpx
import pytest

from app.core.config import Settings
from app.core.errors import ProviderError
from app.providers.api_football import APIFootball


def provider(service, handler, sleep=None):
    async def no_wait(seconds):
        pass

    return APIFootball(
        Settings(
            _env_file=None,
            api_football_key="test-key",
            api_daily_budget=100000,
            external_services_enabled=True,
        ),
        service.store,
        transport=httpx.MockTransport(handler),
        sleep=sleep or no_wait,
    )


async def test_normalization_and_optional_nulls(service, raw_fixture):
    p = provider(service, lambda r: httpx.Response(200, json={"response": [], "errors": []}))
    try:
        game = p.normalize_game(raw_fixture)
        assert game.home_score is None and game.venue is None
        assert game.status == "scheduled" and game.source.demo is False
        assert p.normalize_game(raw_fixture).id == game.id
        with pytest.raises(ProviderError):
            p.normalize_game({"fixture": {}})
    finally:
        await p.close()


async def test_retry_429_backoff_and_cache(service):
    calls, waits = [], []

    def handler(request):
        calls.append(request)
        return (
            httpx.Response(429, headers={"retry-after": "2"})
            if len(calls) == 1
            else httpx.Response(
                200, json={"response": [{"name": "test"}], "errors": [], "paging": {"total": 1}}
            )
        )

    async def sleep(seconds):
        waits.append(seconds)

    p = provider(service, handler, sleep)
    try:
        a = await p.request("/test-retry")
        b = await p.request("/test-retry")
        assert a == b == [{"name": "test"}]
        assert len(calls) == 2 and waits == [2]
        assert calls[0].headers["x-apisports-key"] == "test-key"
    finally:
        await p.close()


async def test_incomplete_pagination_rejected(service):
    p = provider(
        service, lambda r: httpx.Response(200, json={"response": [], "paging": {"total": 2}})
    )
    with pytest.raises(ProviderError, match="incompleta"):
        await p.request("/test-paging")
    await p.close()


async def test_coverage_prevents_optional_call(service, raw_fixture):
    paths = []

    def handler(request):
        paths.append(request.url.path)
        return httpx.Response(
            200,
            json={
                "response": [
                    {
                        "league": {"id": 39, "name": "Test"},
                        "country": {"name": "England"},
                        "seasons": [{"year": 2026, "coverage": {"injuries": False}}],
                    }
                ]
            },
        )

    p = provider(service, handler)
    game = p.normalize_game(raw_fixture)
    assert await p.optional(game, "injuries") == []
    assert paths == ["/leagues"]
    await p.close()


async def test_team_statistics_object_envelope(service):
    p = provider(
        service,
        lambda r: httpx.Response(
            200, json={"response": {"fixtures": {"played": {"total": 5}}}, "errors": []}
        ),
    )
    result = await p.team_statistics(1, 39, 2026)
    assert result[0]["fixtures"]["played"]["total"] == 5
    await p.close()


async def test_http_error_envelope_and_timeout(service):
    for label, handler in [
        ("http", lambda r: httpx.Response(401)),
        (
            "envelope",
            lambda r: httpx.Response(200, json={"errors": {"token": "Invalid"}, "response": []}),
        ),
        ("bad-json", lambda r: httpx.Response(200, text="not json")),
    ]:
        p = provider(service, handler)
        with pytest.raises(ProviderError):
            await p.request("/test-error-" + label)
        await p.close()


async def test_transport_retry_exhaustion(service):
    calls = []

    def handler(request):
        calls.append(request)
        raise httpx.ReadTimeout("timeout", request=request)

    p = provider(service, handler)
    with pytest.raises(ProviderError):
        await p.request("/test-timeout")
    assert len(calls) == 3
    await p.close()
