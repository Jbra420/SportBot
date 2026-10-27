import json
import logging
import time
from contextlib import asynccontextmanager
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.api.v1.routes import router
from app.core.config import Settings, get_settings
from app.core.errors import DomainError
from app.db.session import make_database
from app.providers.api_football import APIFootball
from app.repositories.store import Store
from app.services.sports import SportsService

logger = logging.getLogger("sportbot")
if not logger.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(message)s"))
    logger.addHandler(handler)
logger.setLevel(logging.INFO)
logger.propagate = False


def create_app(settings: Settings | None = None):
    settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app):
        if settings.app_env == "production":
            raise RuntimeError(
                "Esta versión requiere ejecución local. Integra autenticación antes de exponerla."
            )
        engine, sessions = make_database(settings.database_url)
        app.state.service = SportsService(Store(sessions), settings)
        app.state.provider = APIFootball(settings, app.state.service.store)
        await app.state.service.initialize_demo()
        yield
        await app.state.provider.close()
        engine.dispose()

    app = FastAPI(
        title="SportBot API",
        version="0.1.0",
        lifespan=lifespan,
        description="Análisis deportivo local. Demo identificado; pronósticos inmutables.",
    )
    app.add_middleware(
        TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "[::1]", "testserver"]
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.frontend_origin],
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type", "Authorization"],
    )

    @app.middleware("http")
    async def local_guard(request: Request, call_next):
        request_id, started = str(uuid4()), time.monotonic()
        if request.client and request.client.host not in {"127.0.0.1", "::1", "testclient"}:
            return JSONResponse(
                status_code=403,
                content={"error": {"code": "local_only", "message": "Solo acceso local"}},
            )
        if request.method == "POST" and request.headers.get("origin") not in {
            None,
            settings.frontend_origin,
        }:
            return JSONResponse(
                status_code=403,
                content={"error": {"code": "origin_denied", "message": "Origen no autorizado"}},
            )
        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        logger.info(
            json.dumps(
                {
                    "request_id": request_id,
                    "path": request.url.path,
                    "method": request.method,
                    "status": response.status_code,
                    "duration_ms": round((time.monotonic() - started) * 1000, 1),
                }
            )
        )
        return response

    @app.exception_handler(DomainError)
    async def domain_error(request, exc):
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": {"code": exc.code, "message": exc.message}},
        )

    @app.exception_handler(RequestValidationError)
    async def validation_error(request, exc):
        # Do not echo inputs that could contain sensitive values.
        return JSONResponse(
            status_code=422,
            content={
                "error": {
                    "code": "validation_error",
                    "message": "Parámetros inválidos",
                    "fields": [str(e["loc"]) for e in exc.errors()],
                }
            },
        )

    @app.exception_handler(Exception)
    async def unexpected_error(request, exc):
        logger.error(json.dumps({"path": request.url.path, "error_type": type(exc).__name__}))
        return JSONResponse(
            status_code=500,
            content={
                "error": {
                    "code": "internal_error",
                    "message": "Error interno. Consulta los registros del servidor.",
                }
            },
        )

    app.include_router(router)
    return app


app = create_app()
