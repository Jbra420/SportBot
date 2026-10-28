"""Explain a published forecast, without publishing or changing model inputs."""

from datetime import UTC, datetime
from uuid import uuid4

from app.predictions.evaluation import metrics
from app.predictions.football.poisson import LABELS
from app.schemas.domain import Prediction, Status
from app.schemas.risk import RiskComparison, RiskEvidence, RiskReport, RiskValidation
from app.services.odds import fair_decimal_odds

RISK_VERSION = "1.0.0"
RULES = (
    "90 minutos más descuento; condicionado a que se complete el tiempo reglamentario. "
    "No incluye prórroga, penaltis, push ni anulaciones; estos últimos no están modelados."
)


def market_wins(code: str, home: int, away: int) -> bool:
    return {
        "home": home > away,
        "draw": home == away,
        "away": home < away,
        "1x": home >= away,
        "x2": home <= away,
        "12": home != away,
        "over15": home + away > 1,
        "over25": home + away > 2,
        "under25": home + away < 3,
        "btts_yes": home > 0 and away > 0,
        "btts_no": home == 0 or away == 0,
    }[code]


def validation(service, game, prediction) -> RiskValidation:
    probabilities, outcomes, seen = [], [], set()
    for run in service.store.history(game.source.demo):
        if (
            run.game_id in seen
            or not run.available
            or run.model != prediction.model
            or run.version != prediction.version
        ):
            continue
        event = service.game(run.game_id)
        if (
            event.competition.id != game.competition.id
            or event.competition.season != game.competition.season
            or run.created_at >= event.starts_at
        ):
            continue
        result = service.store.result(run.id)
        p = {m.code: m.probability for m in run.markets}
        if result and all(k in p for k in ("home", "draw", "away")):
            seen.add(run.game_id)
            probabilities.append([p[k] for k in ("home", "draw", "away")])
            outcomes.append(result["outcome"])
    evaluation = metrics(probabilities, outcomes)
    return RiskValidation(
        observations=evaluation["observations"],
        brier_score=evaluation["brier_score"],
        log_loss=evaluation["log_loss"],
        demo=game.source.demo,
    )


def analyze_risk(service, game_id, market: str, *, as_of=None) -> RiskReport:
    game = service.game(game_id)
    timestamp = as_of or datetime.now(UTC)
    published = service.store.latest_prediction(game.id, game.source.demo)
    # One publication read: a concurrent job cannot turn a placeholder UUID into a false FK.
    prediction = published or Prediction(
        id=uuid4(),
        game_id=game.id,
        created_at=timestamp,
        available=False,
        reason="Sin publicación probabilística. Ejecuta predictions antes del inicio.",
        sources=[game.source],
        demo=game.source.demo,
    )
    snapshot = prediction.snapshot
    home = [r for r in snapshot if r["home"] == str(game.home.id)]
    away = [r for r in snapshot if r["away"] == str(game.away.id)]
    events = [datetime.fromisoformat(r["starts_at"]) for r in snapshot]
    observed = [datetime.fromisoformat(r["observed_at"]) for r in snapshot if r.get("observed_at")]
    target = prediction.parameters.get("target", {})
    coverage = target.get("coverage", {})
    evidence = RiskEvidence(
        league_games=len(snapshot),
        home_at_home=len(home),
        away_at_away=len(away),
        first_event_at=min(events, default=None),
        last_event_at=max(events, default=None),
        latest_observed_at=max(observed, default=None),
        age_days=max(0, (timestamp - max(events)).days) if events else None,
        coverage=coverage,
        scope=f"{game.competition.name} · temporada {game.competition.season} · local en casa / visitante fuera",
    )
    reason = None
    selected = next((m for m in prediction.markets if m.code == market), None)
    if market not in LABELS:
        reason = "Mercado sin reglas binarias modeladas; no se calcula su complemento."
    elif not published or not prediction.available:
        reason = prediction.reason or "No hay snapshot probabilístico publicado evaluable."
    elif prediction.model != "football-poisson" or prediction.version not in {"1.0.0", "1.1.0"}:
        reason = "Modelo/versión sin contrato de riesgo verificado."
    elif game.time_precision != "exact":
        reason = "Solo se conoce la fecha del evento; hora de inicio sin verificar."
    elif game.status != Status.scheduled or timestamp >= game.starts_at:
        reason = "Análisis previo al partido: el evento ya comenzó o no está programado."
    elif prediction.created_at >= game.starts_at:
        reason = "La publicación no es anterior al inicio."
    elif target and any(
        target.get(k) != value
        for k, value in {
            "home_id": str(game.home.id),
            "away_id": str(game.away.id),
            "competition_id": str(game.competition.id),
            "season": game.competition.season,
            "starts_at": game.starts_at.isoformat(),
        }.items()
    ):
        reason = "El evento cambió desde el snapshot; requiere una nueva publicación."
    elif len(snapshot) < 40 or len(home) < 8 or len(away) < 8:
        reason = "Snapshot sin historial pertinente suficiente: 40 de liga y 8 por localía."
    elif not selected or fair_decimal_odds(selected.probability) is None:
        reason = "Probabilidad sin cuota finita en el dominio abierto (0, 1)."
    p = selected.probability if reason is None else None
    pertinent = {r["id"]: r for r in [*home, *away]}
    wins = (
        sum(market_wins(market, r["home_goals"], r["away_goals"]) for r in pertinent.values())
        if market in LABELS
        else 0
    )
    failures = len(pertinent) - wins
    limitations = [
        "Riesgo del evento: probabilidad de que la selección no se cumpla bajo las reglas indicadas; no mide la certeza del modelo.",
        "Incertidumbre sin cuantificar: no se estiman intervalos, puntuaciones de confianza ni categorías de seguridad.",
        "Poisson independiente, sin ajustes por bajas, alineaciones, fuerza dinámica ni dependencia de goles.",
        "Los recuentos observados describen una muestra; no son la probabilidad del próximo partido.",
        "La cobertura no garantiza información completa; los datos opcionales no entran en este modelo.",
    ]
    if game.source.demo:
        limitations.insert(0, "Demostración ficticia, excluida de análisis y métricas reales.")
    if not target:
        limitations.append(
            "Snapshot anterior sin contexto completo del evento/cobertura; no se reconstruye retroactivamente."
        )
    return RiskReport(
        id=uuid4(),
        risk_version=RISK_VERSION,
        game_id=game.id,
        event=f"{game.home.name} — {game.away.name}",
        market=market,
        label=LABELS.get(market, market),
        rules=RULES,
        assessed_at=timestamp,
        prediction_id=prediction.id if published else None,
        model=prediction.model,
        model_version=prediction.version,
        prediction_created_at=prediction.created_at if published else None,
        available=reason is None,
        reason=reason,
        probability=p,
        failure_probability=1 - p if p is not None else None,
        fair_odds=fair_decimal_odds(p) if p is not None else None,
        odds_basis="Cuota justa teórica individual del modelo, decimal, margen cero. No es una oferta comercial ni evidencia independiente de valor.",
        uncertainty="Sin cuantificar · experimental / validación insuficiente",
        evidence=evidence,
        validation=validation(service, game, prediction),
        observed_for=[
            f"La selección se cumplió en {wins} de {len(pertinent)} partidos históricos de estos equipos en las localías pertinentes."
        ]
        if pertinent and market in LABELS
        else [],
        observed_against=[
            f"La selección no se cumplió en {failures} de {len(pertinent)} partidos de esa misma muestra."
        ]
        if pertinent and market in LABELS
        else [],
        limitations=limitations,
        sources=prediction.sources,
        demo=prediction.demo,
    )


def compare_risks(items: list[RiskReport]) -> RiskComparison:
    # Different samples or overlapping markets never imply a reliable ranking.
    groups = [
        {"home", "draw", "away"},
        {"1x", "x2", "12"},
        {"over25", "under25"},
        {"btts_yes", "btts_no"},
    ]
    comparable = (
        len(items) > 1
        and all(r.available for r in items)
        and len({(r.game_id, r.prediction_id) for r in items}) == 1
        and any({r.market for r in items}.issubset(group) for group in groups)
    )
    warnings = ["Sin modelo conjunto: probabilidad y cuota justa conjuntas sin estimación."]
    if len({r.game_id for r in items}) < len(items):
        warnings.append(
            "Selecciones del mismo evento: pueden solaparse, depender o ser incompatibles. No se suman ni multiplican sus probabilidades."
        )
    incompatible = [
        {"home", "draw"},
        {"home", "away"},
        {"draw", "away"},
        {"over25", "under25"},
        {"btts_yes", "btts_no"},
    ]
    for i, first in enumerate(items):
        for second in items[i + 1 :]:
            if first.game_id == second.game_id and {first.market, second.market} in incompatible:
                warnings.append(f"Incompatibles en 90 minutos: {first.label} / {second.label}.")
    return RiskComparison(
        items=items,
        comparable=comparable,
        comparison_message="Comparación descriptiva, sin ranking: revisa reglas, muestras y limitaciones de cada selección.",
        warnings=warnings,
    )
