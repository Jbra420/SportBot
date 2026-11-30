#!/usr/bin/env python3
"""Start a compiled, loopback-only SportBot workspace without paid services."""

import argparse
import json
import os
import shutil
import signal
import socket
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def configured_assistant() -> str:
    """ASSISTANT_MODE chosen in backend/.env (environment wins), without loading secrets."""
    if os.environ.get("ASSISTANT_MODE"):
        return os.environ["ASSISTANT_MODE"].strip().lower()
    try:
        lines = (ROOT / "backend/.env").read_text().splitlines()
    except OSError:
        return "local"
    for line in lines:
        key, _, value = line.partition("=")
        if key.strip() == "ASSISTANT_MODE":
            return value.strip().strip("'\"").lower()
    return "local"


def stop(process):
    if process.poll() is not None:
        return
    try:
        os.killpg(process.pid, signal.SIGTERM)
    except ProcessLookupError:
        return
    try:
        process.wait(timeout=5)
    except subprocess.TimeoutExpired:
        try:
            os.killpg(process.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        process.wait(timeout=5)


def main():
    parser = argparse.ArgumentParser(
        description="SportBot local: SQLite, historial gratuito y asistente guiado; sin servicios externos"
    )
    parser.add_argument(
        "--skip-build", action="store_true", help="Usar el build frontend ya existente"
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Comprobar dependencias sin iniciar servidores ni escribir datos",
    )
    args = parser.parse_args()
    python = ROOT / "backend/.venv/bin/python"
    npm = shutil.which("npm")
    checks = {
        "python_backend": python.is_file(),
        "npm": bool(npm),
        "frontend_dependencies": (ROOT / "frontend/node_modules").is_dir(),
        "bundled_history": (ROOT / "backend/data/openfootball/manifest.json").is_file(),
    }
    if args.check:
        print(
            json.dumps(
                {
                    "ready": all(checks.values()),
                    "checks": checks,
                    "external_services_enabled": False,
                    "assistant_mode": "gemini" if configured_assistant() == "gemini" else "local",
                },
                indent=2,
            )
        )
        return 0 if all(checks.values()) else 1
    if not all(checks.values()):
        print(
            "Faltan dependencias locales. Sigue el arranque de README.md; el lanzador no instala paquetes automáticamente.",
            file=sys.stderr,
        )
        return 1
    for port in (8000, 3000):
        try:
            with socket.socket() as probe:
                probe.bind(("127.0.0.1", port))
        except OSError:
            print(
                f"El puerto local {port} está ocupado o no disponible. No se detienen procesos ajenos.",
                file=sys.stderr,
            )
            return 1
    env = {
        **os.environ,
        "EXTERNAL_SERVICES_ENABLED": "false",
        # Gemini is an explicit opt-in with its own quota; anything else stays local.
        "ASSISTANT_MODE": "gemini" if configured_assistant() == "gemini" else "local",
        "APP_ENV": "development",
        "DATA_PROVIDER_MODE": "live",
        "FRONTEND_ORIGIN": "http://localhost:3000",
        "NEXT_PUBLIC_API_BASE_URL": "http://localhost:8000/api/v1",
    }
    bootstrap = """
from zoneinfo import ZoneInfo
from app.core.config import get_settings
from app.db.session import make_database
from app.repositories.store import Store
from app.jobs.import_openfootball import import_dataset
s=get_settings()
if not s.database_url.startswith('sqlite:'):
    raise SystemExit('El lanzador local requiere DATABASE_URL SQLite en backend/.env; no se modifica la conexión configurada.')
e,sessions=make_database(s.database_url)
store=Store(sessions)
if not store.query_games(False,ZoneInfo(s.app_timezone),page_size=1)[1]:
    print('Primera ejecución: importando explícitamente el historial gratuito OpenFootball CC0 incluido.')
    import_dataset(store)
e.dispose()
"""
    subprocess.run([str(python), "-c", bootstrap], cwd=ROOT / "backend", env=env, check=True)
    if not args.skip_build:
        subprocess.run([npm, "run", "build"], cwd=ROOT / "frontend", env=env, check=True)
    elif not (ROOT / "frontend/.next/BUILD_ID").is_file():
        print("No existe build frontend. Ejecuta de nuevo sin --skip-build.", file=sys.stderr)
        return 1
    processes = []

    def interrupted(signum, frame):
        raise KeyboardInterrupt

    signal.signal(signal.SIGINT, interrupted)
    signal.signal(signal.SIGTERM, interrupted)
    try:
        processes.append(
            subprocess.Popen(
                [
                    str(python),
                    "-m",
                    "uvicorn",
                    "app.main:app",
                    "--host",
                    "127.0.0.1",
                    "--port",
                    "8000",
                ],
                cwd=ROOT / "backend",
                env=env,
                start_new_session=True,
            )
        )
        processes.append(
            subprocess.Popen(
                [npm, "run", "start"], cwd=ROOT / "frontend", env=env, start_new_session=True
            )
        )
        print(
            "SportBot: http://localhost:3000 · perfil local sin servicios externos. Ctrl+C cierra ambos servicios.",
            flush=True,
        )
        while all(process.poll() is None for process in processes):
            time.sleep(0.25)
        return next((process.returncode for process in processes if process.returncode), 1)
    except KeyboardInterrupt:
        return 0
    finally:
        for process in reversed(processes):
            stop(process)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except subprocess.CalledProcessError:
        sys.exit(
            "No se pudo completar el arranque. Consulta el error anterior; no se inició un servicio de pago."
        )
