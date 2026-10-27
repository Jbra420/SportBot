import math

from app.core.errors import DomainError
from app.schemas.domain import AccumulatorInput, AccumulatorResult
from app.services.risk import analyze_risk, compare_risks


def analyze_accumulator(data: AccumulatorInput, service) -> AccumulatorResult:
    selections = []
    reports = []
    warnings = [
        "Sin modelo conjunto: no hay estimación fiable de probabilidad conjunta ni de valor esperado total.",
        "Retorno potencial teórico, sujeto a que todas las selecciones ganen. No se ejecutan apuestas.",
    ]
    if len({s.game_id for s in data.selections}) != len(data.selections):
        warnings.insert(
            0,
            "Selecciones del mismo partido están correlacionadas; incluso pueden ser incompatibles.",
        )
    for selection in data.selections:
        game = service.game(selection.game_id)
        prediction = service.prediction(selection.game_id)
        market = next((m for m in prediction.markets if m.code == selection.market), None)
        if not market:
            raise DomainError("Mercado sin estimación disponible para este partido", 422)
        report = analyze_risk(service, selection.game_id, selection.market)
        if not report.available:
            raise DomainError(report.reason or "Selección no evaluable", 422)
        reports.append(report)
        selections.append(
            {
                **selection.model_dump(mode="json"),
                "label": market.label,
                "game": f"{game.home.name} — {game.away.name}",
                "implied_probability": 1 / selection.odds,
                "model_probability": market.probability,
                "theoretical_ev_per_unit": market.probability * selection.odds - 1,
                "odds_origin": "manual",
                "odds_observed_at": report.assessed_at.isoformat(),
                "fair_odds": report.fair_odds,
                "demo": prediction.demo,
            }
        )
    total = math.prod(s.odds for s in data.selections)
    warnings.extend(compare_risks(reports).warnings)
    warnings.append(
        "Cuotas manuales sin verificación externa; el producto es aritmético, no una cuota justa conjunta. El EV individual es condicional y no demuestra valor validado."
    )
    return AccumulatorResult(
        total_odds=total,
        gross_return=round(total * data.stake, 2),
        net_profit=round(total * data.stake - data.stake, 2),
        selections=selections,
        warnings=warnings,
    )
