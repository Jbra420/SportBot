"""Deterministic guided answers from stored observations. No LLM or network access."""

import re
import unicodedata
from datetime import UTC, datetime
from uuid import uuid4

from app.core.errors import DomainError
from app.db.models import ChatMessage, ChatThread
from app.schemas.chat import ChatOutput
from app.services.analysis import analyze_competition
from app.services.explorer import explore_competition

SAMPLE_LABELS = {
    "last5": "últimos 5",
    "last10": "últimos 10",
    "last20": "últimos 20",
    "season": "temporada completa",
}
VENUE_LABELS = {"overall": "todas las localías", "home": "en casa", "away": "fuera de casa"}


def _number(value):
    return "sin muestra" if value is None else f"{value:.2f}"


def _sample_text(sample, report):
    p = sample.performance
    return (
        f"{sample.team.name} · {VENUE_LABELS[sample.venue]}\n"
        f"{report.metric_label}: {SAMPLE_LABELS[report.filters.sample]}. "
        f"Muestra válida: {sample.n} de {sample.selected_games}; excluidos: {sample.excluded_games}.\n"
        f"Media: {_number(sample.mean)}; mediana: {_number(sample.median)}; "
        f"rango: {sample.minimum if sample.minimum is not None else 'sin muestra'}–{sample.maximum if sample.maximum is not None else 'sin muestra'}.\n"
        f"Por encima de {report.filters.threshold:g}: {sample.above_count} de {sample.n}; "
        f"por debajo: {sample.below_count}. Es frecuencia histórica, no probabilidad futura.\n"
        f"Resultados de esta muestra: {p.wins} victorias, {p.draws} empates, {p.losses} derrotas; "
        f"{p.goals_for} GF / {p.goals_against} GC. "
        f"La temporada de esta localía contiene {sample.season_performance.played} resultados válidos."
    )


def _action(message):
    text = "".join(
        c for c in unicodedata.normalize("NFKD", message.lower()) if not unicodedata.combining(c)
    )
    text = re.sub(r"[^a-z0-9 ]", "", text).strip()
    if text in {"que partidos hay hoy", "partidos de hoy"}:
        return "games_today"
    if text in {"que competiciones hay", "que historial real tenemos", "competiciones"}:
        return "catalog"
    if text in {"que fuentes y cobertura tienen los datos", "fuentes y cobertura"}:
        return "coverage"
    if text in {
        "en que se diferencian riesgo e incertidumbre",
        "explica el metodo",
        "como funciona el analisis",
    }:
        return "method"
    return "help"


def respond_local(data, service, owner="local"):
    now = datetime.now(UTC)
    store = service.store
    store.reserve_budget(
        f"local-chat:{owner}:{now:%Y-%m-%d-%H}", 1, service.settings.local_chat_requests_per_hour
    )
    thread_id = str(data.thread_id or uuid4())
    with store.sessions() as db:
        thread = db.get(ChatThread, thread_id)
        if data.thread_id and (thread is None or thread.owner_id != owner):
            raise DomainError("Conversación no encontrada", 404)
    query = data.local_query
    action = query.action if query else _action(data.message)
    sources = []
    if action == "performance":
        report = explore_competition(service, query.competition_id, query.filters)
        message = f"{report.competition.name} · temporada {report.season}\nCorte: {report.as_of.isoformat()}\n\n{_sample_text(report.primary, report)}"
        if report.comparison:
            message += f"\n\nComparación descriptiva con la misma métrica y periodo:\n{_sample_text(report.comparison, report)}"
        message += "\n\nLos rivales y las fechas pueden diferir. No atribuyo ventaja predictiva ni calculo cuotas a partir de la frecuencia. El historial no acredita calendario actual ni datos disponibles antes de partidos antiguos."
        sources = report.sources
    elif action == "games_today":
        page = service.games(day=now.astimezone(service.zone).date(), page_size=20)
        message = (
            f"Encuentros almacenados para hoy en {service.settings.app_timezone}: {page.total}."
        )
        for game in page.items:
            message += f"\n• {game.home.name} — {game.away.name} · {game.competition.name} · {game.status.value}"
            sources.append(game.source)
        if not page.total:
            message += " No hay encuentros observados para esta jornada. El historial de otra temporada no es un calendario actualizado. Puedes estudiarlo desde Competiciones."
    elif action in {"catalog", "coverage"}:
        competitions = (
            [service.store.competition(query.competition_id, service.settings.demo)]
            if query and query.competition_id
            else sorted(service.competitions(), key=lambda c: (c.name, str(c.id)))[:10]
        )
        message = "Competiciones almacenadas y evidencia disponible:"
        for competition in competitions:
            report = analyze_competition(service, competition.id)
            message += f"\n• {competition.name} · {report.season}: {report.counts.teams} equipos, {report.counts.usable_results} resultados utilizables de 90 minutos, {report.counts.scheduled_future} próximos almacenados."
            if action == "coverage":
                for coverage in report.coverage:
                    message += f"\n  {coverage.label}: {coverage.games_with_records} encuentros con registros de {coverage.synced_games} consultados."
            sources.extend(report.sources)
        if not competitions:
            message += " No hay catálogo en este modo. El proyecto incluye un historial gratuito que puede importarse localmente."
        message += "\nLa ausencia de registros no demuestra ausencia de lesiones. La cobertura depende de cada fuente y temporada."
    elif action == "method":
        message = (
            "El explorador cuenta resultados observados de 90 minutos. El filtro elige primero el periodo y localía; después excluye marcadores ausentes, sin rellenarlos con cero. Las medias de muestra y temporada se muestran por separado.\n\n"
            "Riesgo del evento e incertidumbre son dimensiones distintas: una probabilidad estimada no acredita confianza alta. La frecuencia de una muestra no es una probabilidad futura. El modelo Poisson y sus cuotas teóricas son experimentales; las cuotas individuales se calculan en backend como 1/p únicamente cuando procede.\n\n"
            "No hay probabilidad conjunta validada para combinadas. Una importación observada hoy no permite inventar pronósticos que supuestamente existían antes de partidos antiguos."
        )
    else:
        message = (
            "Este asistente local responde consultas guiadas con cálculos y plantillas; no es un modelo generativo ni interpreta cualquier pregunta.\n\n"
            "Puedes consultar: «¿Qué partidos hay hoy?», «¿Qué competiciones hay?», «¿Qué fuentes y cobertura tienen los datos?» o «¿En qué se diferencian riesgo e incertidumbre?».\n\n"
            "Para analizar equipos, abre Competiciones, elige la muestra en el explorador y pulsa «Explicar esta muestra». Recibirás un informe calculado con esos filtros."
        )
    if service.settings.demo:
        message = (
            "DEMO: equipos y resultados ficticios, sin evidencia de rendimiento real.\n\n" + message
        )
    with store.sessions.begin() as db:
        if db.get(ChatThread, thread_id) is None:
            db.add(ChatThread(id=thread_id, owner_id=owner))
            db.flush()
        db.add(ChatMessage(thread_id=thread_id, role="user", content=data.message))
        db.add(ChatMessage(thread_id=thread_id, role="assistant", content=message))
    return ChatOutput(
        thread_id=thread_id,
        message=message,
        sources=list({s.id: s for s in sources}.values()),
        tool_calls=0 if action in {"help", "method"} else 1,
        updated_at=now,
        mode="local",
    )
