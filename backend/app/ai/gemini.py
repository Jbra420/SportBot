"""Backend-only Gemini gateway with a hard local quota.

Every feature that uses Gemini goes through `GeminiGateway.generate`, which:
- refuses unless GEMINI_ENABLED and a key are configured (kill switch);
- serves identical requests from cache without spending quota;
- reserves one request from an atomic daily budget keyed by the Pacific-time
  date (when Google resets daily quotas) and respects a per-minute window;
- stops for the day locally when Google reports the daily quota is exhausted;
- returns JSON validated with a Pydantic model, never free text.
"""

import asyncio
import hashlib
import json
import time
from collections import deque
from datetime import UTC, datetime, timedelta
from typing import TypeVar
from zoneinfo import ZoneInfo

import httpx
from pydantic import BaseModel, ValidationError

from app.core.errors import DomainError

BASE_URL = "https://generativelanguage.googleapis.com/v1beta"
PACIFIC = ZoneInfo("America/Los_Angeles")
Model = TypeVar("Model", bound=BaseModel)


class GeminiError(DomainError):
    def __init__(self, message: str, status_code: int = 502, code: str = "gemini_error"):
        super().__init__(message, status_code, code)


class GeminiResult[M](BaseModel):
    data: M
    model: str
    from_cache: bool
    prompt_tokens: int = 0
    output_tokens: int = 0
    created_at: datetime


def quota_day(now: datetime | None = None) -> str:
    return (now or datetime.now(UTC)).astimezone(PACIFIC).date().isoformat()


def next_reset(now: datetime | None = None) -> datetime:
    local = (now or datetime.now(UTC)).astimezone(PACIFIC)
    midnight = datetime.combine(local.date() + timedelta(days=1), datetime.min.time(), PACIFIC)
    return midnight.astimezone(UTC)


class _Window:
    def __init__(self, clock=time.monotonic):
        self.clock, self.calls, self.lock = clock, deque(), asyncio.Lock()

    async def acquire(self, limit: int, sleep):
        async with self.lock:
            while True:
                now = self.clock()
                while self.calls and now - self.calls[0] >= 60:
                    self.calls.popleft()
                if len(self.calls) < limit:
                    self.calls.append(now)
                    return
                await sleep(60 - (now - self.calls[0]) + 0.1)


_window = _Window()


def _retry_delay(body: dict) -> float | None:
    for detail in (body.get("error") or {}).get("details") or []:
        delay = detail.get("retryDelay") if isinstance(detail, dict) else None
        if isinstance(delay, str) and delay.endswith("s"):
            try:
                return float(delay[:-1])
            except ValueError:
                return None
    return None


def _daily_exhausted(body: dict) -> bool:
    text = json.dumps(body).lower()
    return "perday" in text or "per_day" in text or "quota_exceeded" in text or "daily" in text


def _access_message(body: dict) -> str:
    """Actionable reason for 401/403 without echoing credentials."""
    remote = str((body.get("error") or {}).get("message") or "")[:300]
    if "free tier is not available" in remote.lower():
        return (
            "Google no habilita el plan gratuito de Gemini para este proyecto. "
            "Verifica el proyecto en aistudio.google.com/projects (código QR con el móvil) "
            "o usa una clave de un proyecto creado desde AI Studio; SportBot no activa "
            "facturación"
        )
    if "verif" in remote.lower():
        return "Google requiere verificar el proyecto en AI Studio antes de usar Gemini"
    return "Gemini rechazó la clave o el proyecto" + (f": {remote}" if remote else "")


class GeminiGateway:
    def __init__(self, settings, store, transport=None, sleep=asyncio.sleep, window=None):
        self.settings, self.store, self.sleep = settings, store, sleep
        self.window = window or _window
        self.client = httpx.AsyncClient(
            base_url=BASE_URL,
            timeout=45,
            headers={"x-goog-api-key": settings.gemini_api_key.get_secret_value()},
            transport=transport,
        )

    async def close(self):
        await self.client.aclose()

    @staticmethod
    def availability(settings) -> str | None:
        if not settings.gemini_enabled:
            return "Gemini no está activado (GEMINI_ENABLED=false)"
        if not settings.gemini_api_key.get_secret_value():
            return "Falta GEMINI_API_KEY en backend/.env"
        return None

    @staticmethod
    def keys(day: str) -> dict[str, str]:
        return {
            "requests": f"gemini:requests:{day}",
            "tokens": f"gemini:tokens:{day}",
            "exhausted": f"gemini:exhausted:{day}",
        }

    def usage(self) -> dict:
        day = quota_day()
        keys = self.keys(day)
        return {
            "day": day,
            "requests_used": self.store.budget_used(keys["requests"]),
            "tokens_used": self.store.budget_used(keys["tokens"]),
            "remote_exhausted": self.store.cache_get(keys["exhausted"]) is not None,
            "resets_at": next_reset(),
        }

    def _body(self, system: str, prompt: str, schema: dict) -> dict:
        config = {
            "responseMimeType": "application/json",
            "responseJsonSchema": schema,
            "maxOutputTokens": self.settings.gemini_max_output_tokens,
        }
        if self.settings.gemini_thinking_level:
            config["thinkingConfig"] = {"thinkingLevel": self.settings.gemini_thinking_level}
        return {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": config,
        }

    async def generate(
        self, *, purpose: str, system: str, prompt: str, output: type[Model]
    ) -> GeminiResult[Model]:
        if reason := self.availability(self.settings):
            raise GeminiError(reason, 503, "gemini_unavailable")
        schema = output.model_json_schema()
        model = self.settings.gemini_model
        body = self._body(system, prompt, schema)
        key = (
            "gemini:cache:"
            + hashlib.sha256(
                json.dumps([purpose, model, body], sort_keys=True).encode()
            ).hexdigest()
        )
        if cached := self.store.cache_get(key):
            return GeminiResult[output](
                data=output.model_validate(cached["data"]),
                model=cached["model"],
                from_cache=True,
                prompt_tokens=cached.get("prompt_tokens", 0),
                output_tokens=cached.get("output_tokens", 0),
                created_at=datetime.fromisoformat(cached["created_at"]),
            )
        payload = await self._send(body)
        return self._parse(payload, output, key, model)

    async def complete(self, body: dict) -> dict:
        """Raw generateContent under the same kill switch, quotas and retries.

        Used by the assistant (function calling). Returns the first candidate.
        """
        if reason := self.availability(self.settings):
            raise GeminiError(reason, 503, "gemini_unavailable")
        payload = await self._send(body)
        if (payload.get("promptFeedback") or {}).get("blockReason"):
            raise GeminiError("Gemini bloqueó la solicitud", 422, "gemini_blocked")
        candidates = payload.get("candidates") or []
        if not candidates:
            raise GeminiError("Gemini no devolvió respuesta", 502)
        return {**candidates[0], "modelVersion": payload.get("modelVersion")}

    async def _send(self, body: dict) -> dict:
        model = self.settings.gemini_model
        day = quota_day()
        keys = self.keys(day)
        if self.store.cache_get(keys["exhausted"]):
            raise GeminiError(
                "Gemini indicó que la cuota diaria se agotó; se reanuda a medianoche (Pacífico)",
                429,
                "gemini_quota",
            )
        if self.store.budget_used(keys["tokens"]) >= self.settings.gemini_daily_tokens:
            raise GeminiError(
                "Tope diario local de tokens de Gemini alcanzado", 429, "gemini_quota"
            )
        for attempt in range(2):
            await self.window.acquire(self.settings.gemini_requests_per_minute, self.sleep)
            try:
                self.store.reserve_budget(keys["requests"], 1, self.settings.gemini_daily_requests)
            except DomainError:
                raise GeminiError(
                    "Tope diario local de solicitudes a Gemini alcanzado; "
                    "se reanuda a medianoche (Pacífico)",
                    429,
                    "gemini_quota",
                ) from None
            try:
                response = await self.client.post(f"/models/{model}:generateContent", json=body)
            except (httpx.TimeoutException, httpx.NetworkError):
                if attempt:
                    raise GeminiError("Gemini no responde; inténtalo más tarde") from None
                await self.sleep(2)
                continue
            try:
                payload = response.json()
            except ValueError:
                payload = {}
            if response.status_code == 429:
                if _daily_exhausted(payload):
                    self.store.cache_set(
                        keys["exhausted"],
                        {"at": datetime.now(UTC).isoformat()},
                        max(int((next_reset() - datetime.now(UTC)).total_seconds()), 60),
                    )
                    raise GeminiError(
                        "Gemini indicó que la cuota diaria se agotó; "
                        "se reanuda a medianoche (Pacífico)",
                        429,
                        "gemini_quota",
                    )
                delay = _retry_delay(payload)
                if attempt or delay is None or delay > 30:
                    raise GeminiError(
                        "Gemini limitó las solicitudes por minuto; espera un momento",
                        429,
                        "gemini_rate",
                    )
                await self.sleep(delay)
                continue
            if response.status_code in (500, 503) and not attempt:
                await self.sleep(2)
                continue
            if response.status_code in (401, 403):
                raise GeminiError(_access_message(payload), 502, "gemini_access")
            if response.status_code == 404:
                raise GeminiError(f"Modelo {model} no disponible; revisa GEMINI_MODEL", 502)
            if response.status_code >= 400:
                raise GeminiError(f"Gemini devolvió HTTP {response.status_code}")
            self._record_tokens(payload, keys)
            return payload
        raise GeminiError("Gemini no pudo completar la solicitud")

    def _record_tokens(self, payload, keys):
        usage = payload.get("usageMetadata") or {}
        total = int(usage.get("totalTokenCount") or 0) or int(
            usage.get("promptTokenCount") or 0
        ) + int(usage.get("candidatesTokenCount") or 0) + int(usage.get("thoughtsTokenCount") or 0)
        self.store.add_usage(keys["tokens"], total)

    def _parse(self, payload, output, cache_key, model) -> GeminiResult:
        usage = payload.get("usageMetadata") or {}
        prompt_tokens = int(usage.get("promptTokenCount") or 0)
        output_tokens = int(usage.get("candidatesTokenCount") or 0) + int(
            usage.get("thoughtsTokenCount") or 0
        )
        if (payload.get("promptFeedback") or {}).get("blockReason"):
            raise GeminiError("Gemini bloqueó la solicitud", 422, "gemini_blocked")
        candidates = payload.get("candidates") or []
        if not candidates:
            raise GeminiError("Gemini no devolvió respuesta", 502)
        candidate = candidates[0]
        if candidate.get("finishReason") not in (None, "STOP"):
            raise GeminiError(
                f"Respuesta de Gemini incompleta ({candidate.get('finishReason')})", 502
            )
        text = "".join(
            part.get("text", "")
            for part in (candidate.get("content") or {}).get("parts") or []
            if not part.get("thought")
        )
        try:
            data = output.model_validate_json(text)
        except ValidationError:
            raise GeminiError(
                "Gemini devolvió un formato que no cumple el esquema; no se usa", 502
            ) from None
        created = datetime.now(UTC)
        self.store.cache_set(
            cache_key,
            {
                "data": data.model_dump(mode="json"),
                "model": payload.get("modelVersion") or model,
                "prompt_tokens": prompt_tokens,
                "output_tokens": output_tokens,
                "created_at": created.isoformat(),
            },
            self.settings.gemini_cache_hours * 3600,
        )
        return GeminiResult[output](
            data=data,
            model=payload.get("modelVersion") or model,
            from_cache=False,
            prompt_tokens=prompt_tokens,
            output_tokens=output_tokens,
            created_at=created,
        )
