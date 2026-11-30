"""Spend exactly one Gemini request to confirm key, model and JSON output.

Sends a fixed sports-free prompt; never personal data. Run only when you want
to verify the configuration: it consumes one request of today's local quota.
"""

import asyncio
import json
import time

from pydantic import BaseModel

from app.ai.gemini import GeminiGateway
from app.core.config import get_settings
from app.core.errors import DomainError
from app.db.session import make_database
from app.repositories.store import Store


class Check(BaseModel):
    ok: bool
    language: str


async def run() -> dict:
    settings = get_settings()
    engine, sessions = make_database(settings.database_url)
    gateway = GeminiGateway(settings, Store(sessions))
    started = time.monotonic()
    try:
        result = await gateway.generate(
            purpose=f"connection-check:{time.time_ns()}",
            system="Responde solo con JSON válido según el esquema.",
            prompt='Devuelve ok=true y language="es".',
            output=Check,
        )
        return {
            "model": result.model,
            "response": result.data.model_dump(),
            "prompt_tokens": result.prompt_tokens,
            "output_tokens": result.output_tokens,
            "seconds": round(time.monotonic() - started, 2),
            "usage": {k: str(v) for k, v in gateway.usage().items()},
        }
    finally:
        await gateway.close()
        engine.dispose()


def main():
    try:
        print(json.dumps(asyncio.run(run()), indent=2, ensure_ascii=False))
    except DomainError as exc:
        print(json.dumps({"error": {"code": exc.code, "message": exc.message}}, ensure_ascii=False))
        raise SystemExit(1) from None


if __name__ == "__main__":
    main()
