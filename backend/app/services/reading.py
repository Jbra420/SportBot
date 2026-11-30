"""AI reading of a matchup: Gemini writes, SportBot verifies.

Gemini only receives the compact public facts of the stored matchup report
(last five of each team, head-to-head, aggregates) with short references
(P1, P2...). Every key it returns must cite existing references and may only
use numbers that appear in those facts; keys that do not comply, or that
forecast, mention odds or betting, are discarded. Readings are stored
append-only and reused while the underlying data do not change.
"""

import hashlib
import json
import re
from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import select

from app.ai.gemini import GeminiGateway
from app.core.errors import DomainError
from app.db.models import MatchupReadingRecord
from app.schemas.reading import AIReading, MatchupReading, ReadingKey, ReadingTokens
from app.services.matchup import analyze_matchup

PROMPT_VERSION = "lectura-2"
MAX_KEYS = 5
NUMBER = re.compile(r"\d+(?:[.,]\d+)?")
FORBIDDEN = re.compile(
    r"apuest|apostar|cuota|probab|pron[oó]stic|predic|ganar[aá]n?\b|perder[aá]n?\b|"
    r"garantiz|seguro que|favorit|valor esperado|stake",
    re.IGNORECASE,
)

SYSTEM = """Eres el analista deportivo de SportBot. Redactas en español neutro una lectura
breve y descriptiva de la forma reciente de dos equipos de fútbol.

Reglas obligatorias:
- Usa EXCLUSIVAMENTE los datos JSON del mensaje. No añadas jugadores, lesiones,
  noticias, estadísticas ni contexto que no esté en ellos.
- Cada cifra que escribas debe aparecer tal cual en los datos (resultados, conteos,
  goles, promedios o porcentajes ya calculados). Si dudas, describe sin cifras.
- Cada clave debe citar en "refs" los identificadores de partidos (P1, P2...) que la
  respaldan.
- No pronostiques resultados, no estimes probabilidades y no menciones apuestas,
  cuotas ni favoritos. Describe lo observado, no lo que ocurrirá.
- Los goles son de 90 minutos. Si la muestra es pequeña o antigua, dilo en la
  limitación.
- Los nombres de campos del JSON son internos: no los copies ("jugados", "de",
  "cumplen"...). Escribe frases naturales, p. ej. "marcó en sus 5 partidos".
- Los duelos directos indican las victorias de cada equipo por su nombre; no
  conviertas victorias de uno en derrotas del otro con otras cifras.
- Entre 3 y 5 claves; frases cortas y concretas."""


def _game_fact(game):
    return {
        "fecha": game.starts_at.date().isoformat(),
        "competicion": game.competition.name,
        "local": game.home.name,
        "visitante": game.away.name,
        "goles_local": game.regulation_home,
        "goles_visitante": game.regulation_away,
    }


def _performance(p):
    return {
        "jugados": p.played,
        "victorias": p.wins,
        "empates": p.draws,
        "derrotas": p.losses,
        "goles_a_favor": p.goals_for,
        "goles_en_contra": p.goals_against,
        "goles_a_favor_por_partido": round(p.goals_for_per_game, 2)
        if p.goals_for_per_game is not None
        else None,
        "goles_en_contra_por_partido": round(p.goals_against_per_game, 2)
        if p.goals_against_per_game is not None
        else None,
        "porterias_a_cero": p.clean_sheets,
        "partidos_marcando": p.scored_games,
    }


def _head_to_head(report, sample):
    """Per-team wording so a summary from one side cannot be misread."""
    home, away = report.home.team.name, report.away.team.name
    p = report.head_to_head.performance
    data = sample(report.head_to_head)
    return {
        "jugados": p.played,
        f"victorias de {home}": p.wins,
        f"victorias de {away}": p.losses,
        "empates": p.draws,
        f"goles de {home}": p.goals_for,
        f"goles de {away}": p.goals_against,
        "partidos en que marcaron ambos": next(
            (t.count for t in report.head_to_head.trends if t.key == "both_score"), None
        ),
        "partidos": data["partidos"],
    }


def build_facts(report):
    refs, games = {}, {}

    def ref(game):
        key = str(game.id)
        if key not in refs:
            refs[key] = f"P{len(refs) + 1}"
            games[refs[key]] = _game_fact(game)
        return refs[key]

    def sample(s, *, team=None):
        usable = [g for g in s.games if g.regulation_home is not None]
        return {
            **({"equipo": team} if team else {}),
            **_performance(s.performance),
            "tendencias": [
                {
                    "tendencia": t.label,
                    "cumplen": t.count,
                    "de": t.n,
                    "porcentaje": round(t.frequency * 100) if t.frequency is not None else None,
                }
                for t in s.trends
            ],
            "partidos": [ref(g) for g in usable],
        }

    facts = {
        "corte": report.as_of.date().isoformat(),
        "nota": "Goles de 90 minutos. Últimos partidos de todas las competiciones almacenadas.",
        "equipo_local_elegido": sample(report.home.recent, team=report.home.team.name),
        "equipo_visitante_elegido": sample(report.away.recent, team=report.away.team.name),
        "duelos_directos": _head_to_head(report, sample),
        "proximos_entre_ambos": [_game_fact(g) for g in report.scheduled_meetings[:2]],
        "partidos": games,
    }
    return facts, {v: k for k, v in refs.items()}


def _allowed_numbers(facts) -> set[float]:
    allowed: set[float] = set()

    def walk(value):
        if isinstance(value, bool) or value is None:
            return
        if isinstance(value, int | float):
            allowed.add(round(float(value), 2))
        elif isinstance(value, str):
            for token in re.findall(r"\d+", value):
                allowed.add(float(int(token)))
        elif isinstance(value, dict):
            for item in value.values():
                walk(item)
        elif isinstance(value, list):
            for item in value:
                walk(item)

    walk(facts)
    allowed.update(round(v, 1) for v in list(allowed))
    return allowed


def _numbers_ok(text: str, allowed: set[float]) -> bool:
    text = re.sub(r"\bP\d+\b", "", text)
    for token in NUMBER.findall(text):
        value = round(float(token.replace(",", ".")), 2)
        if value not in allowed and round(value, 1) not in allowed:
            return False
    return True


def verify(reading: AIReading, facts, ref_to_id):
    allowed = _allowed_numbers(facts)
    keys, reasons = [], []
    for key in reading.claves:
        text = f"{key.titulo} {key.texto}"
        refs = [r.strip() for r in key.refs if r.strip()]
        if not refs or any(r not in ref_to_id for r in refs):
            reasons.append(f"«{key.titulo}»: cita partidos inexistentes o no cita ninguno")
        elif FORBIDDEN.search(text):
            reasons.append(f"«{key.titulo}»: lenguaje de pronóstico o apuestas")
        elif not _numbers_ok(text, allowed):
            reasons.append(f"«{key.titulo}»: contiene cifras que no están en los datos")
        else:
            keys.append(
                ReadingKey(
                    title=key.titulo.strip()[:120],
                    text=key.texto.strip()[:500],
                    kind=key.tipo,
                    refs=list(dict.fromkeys(refs)),
                    game_ids=list(dict.fromkeys(ref_to_id[r] for r in refs)),
                )
            )
    headline = reading.titular.strip()
    if FORBIDDEN.search(headline) or not _numbers_ok(headline, allowed):
        headline = "Lectura descriptiva de la forma reciente"
        reasons.append("Titular sustituido: no cumplía las reglas de datos")
    limitation = reading.limitacion.strip()
    if FORBIDDEN.search(limitation) or not _numbers_ok(limitation, allowed):
        limitation = "Muestra limitada a los partidos almacenados; no anticipa resultados."
    return headline[:200], keys[:MAX_KEYS], limitation[:400], reasons


def _stored(sessions, fingerprint):
    with sessions() as db:
        row = db.scalar(
            select(MatchupReadingRecord)
            .where(MatchupReadingRecord.fingerprint == fingerprint)
            .order_by(MatchupReadingRecord.created_at.desc())
        )
        return MatchupReading.model_validate(row.payload) if row else None


async def read_matchup(service, selection, gateway: GeminiGateway | None = None):
    report = analyze_matchup(service, selection)
    facts, ref_to_id = build_facts(report)
    if not facts["partidos"]:
        raise DomainError("No hay partidos con resultado para redactar una lectura", 422)
    model = service.settings.gemini_model
    data = json.dumps(facts, sort_keys=True, ensure_ascii=False)
    fingerprint = hashlib.sha256(f"{PROMPT_VERSION}|{model}|{data}".encode()).hexdigest()
    sessions = service.store.sessions
    if previous := _stored(sessions, fingerprint):
        return previous.model_copy(update={"reused": True})

    own = gateway is None
    gateway = gateway or GeminiGateway(service.settings, service.store)
    try:
        result = await gateway.generate(
            purpose=f"matchup-reading:{PROMPT_VERSION}",
            system=SYSTEM,
            prompt="Datos del enfrentamiento (JSON):\n" + data,
            output=AIReading,
        )
    finally:
        if own:
            await gateway.close()
    headline, keys, limitation, reasons = verify(result.data, facts, ref_to_id)
    if len(keys) < 2:
        raise DomainError(
            "La lectura de la IA no superó la verificación de datos y se descartó; "
            "vuelve a intentarlo más tarde",
            502,
            "reading_rejected",
        )
    reading = MatchupReading(
        id=uuid4(),
        prompt_version=PROMPT_VERSION,
        created_at=datetime.now(UTC),
        as_of=report.as_of,
        model=result.model,
        reused=False,
        home=report.home.team,
        away=report.away.team,
        fingerprint=fingerprint,
        headline=headline,
        keys=keys,
        limitation=limitation,
        discarded=len(reasons),
        discarded_reasons=reasons,
        tokens=ReadingTokens(prompt=result.prompt_tokens, output=result.output_tokens),
        sources=report.sources,
        demo=report.demo,
    )
    with sessions.begin() as db:
        db.add(
            MatchupReadingRecord(
                id=str(reading.id),
                home_id=str(reading.home.id),
                away_id=str(reading.away.id),
                fingerprint=fingerprint,
                method_version=f"{reading.version}:{PROMPT_VERSION}",
                payload=reading.model_dump(mode="json"),
                created_at=reading.created_at,
            )
        )
    return reading
