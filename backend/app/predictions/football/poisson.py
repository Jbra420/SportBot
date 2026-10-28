"""Independent Poisson goals, league-relative home/away attack and defense rates.

Use only finished regulation-time observations known before cutoff; 8 observations
per team/venue and 40 per league minimum. Three pseudo-games shrink rates to the
league mean. No injuries/lineups adjustment is claimed in version 1.1.0.
"""

from datetime import UTC, datetime
from uuid import uuid4

import numpy as np
import pandas as pd
from scipy.stats import poisson

from app.schemas.domain import Game, Market, Prediction, Status

LABELS = {
    "home": "Victoria local",
    "draw": "Empate",
    "away": "Victoria visitante",
    "1x": "Doble oportunidad 1X",
    "x2": "Doble oportunidad X2",
    "12": "Doble oportunidad 12",
    "over15": "Más de 1.5 goles",
    "over25": "Más de 2.5 goles",
    "under25": "Menos de 2.5 goles",
    "btts_yes": "Ambos marcan · Sí",
    "btts_no": "Ambos marcan · No",
}


def predict(game: Game, history: list[Game], cutoff: datetime | None = None) -> Prediction:
    cutoff = min(cutoff or datetime.now(UTC), game.starts_at)
    eligible = [
        g
        for g in history
        if g.id != game.id
        and g.status == Status.finished
        and g.competition.id == game.competition.id
        and g.competition.season == game.competition.season
        and g.source.demo == game.source.demo
        and g.starts_at < cutoff
        and g.finished_at is not None
        and g.finished_at < cutoff
        and (g.source.demo or g.source.updated_at < cutoff)
        and g.regulation_home is not None
        and g.regulation_away is not None
    ]
    eligible.sort(key=lambda g: (g.starts_at, str(g.id)))
    snapshot = [
        {
            "id": str(g.id),
            "starts_at": g.starts_at.isoformat(),
            "finished_at": g.finished_at.isoformat(),
            "home": str(g.home.id),
            "away": str(g.away.id),
            "home_goals": g.regulation_home,
            "away_goals": g.regulation_away,
            "source_id": g.source.id,
            "observed_at": g.source.updated_at.isoformat(),
        }
        for g in eligible
    ]
    base = dict(
        id=uuid4(),
        game_id=game.id,
        created_at=datetime.now(UTC),
        version="1.1.0",
        sources=[game.source],
        demo=game.source.demo,
        snapshot=snapshot,
        parameters={
            "cutoff": cutoff.isoformat(),
            "min_league": 40,
            "min_per_venue": 8,
            "shrinkage": 3,
            "target": {
                "home_id": str(game.home.id),
                "away_id": str(game.away.id),
                "competition_id": str(game.competition.id),
                "season": game.competition.season,
                "starts_at": game.starts_at.isoformat(),
                "coverage": game.competition.coverage,
            },
        },
    )
    warnings = [
        "Goles independientes; no incorpora bajas, alineaciones ni dependencia de marcadores.",
        "Estimaciones sin garantía de rentabilidad; no equivalen a cuotas de una casa.",
    ]
    if game.source.demo:
        warnings.insert(
            0,
            "Datos ficticios: probabilidades de demostración calculadas sobre historial sintético.",
        )
    if game.sport != "football":
        return Prediction(
            **base, available=False, reason="Modelo exclusivo de fútbol", warnings=warnings
        )
    if game.time_precision != "exact":
        return Prediction(
            **base,
            available=False,
            reason="Hora de inicio sin verificar: solo se conoce la fecha.",
            warnings=warnings,
        )
    if len(eligible) < 40:
        return Prediction(
            **base,
            available=False,
            reason="Historial insuficiente: mínimo 40 partidos de liga.",
            warnings=warnings,
        )
    frame = pd.DataFrame(snapshot)
    home = frame[frame.home == str(game.home.id)]
    away = frame[frame.away == str(game.away.id)]
    if len(home) < 8 or len(away) < 8:
        return Prediction(
            **base,
            available=False,
            reason="Historial insuficiente: mínimo 8 partidos del local en casa y del visitante fuera.",
            warnings=warnings,
        )
    lh, la = float(frame.home_goals.mean()), float(frame.away_goals.mean())
    if lh <= 0 or la <= 0:
        return Prediction(
            **base, available=False, reason="Medias de liga degeneradas", warnings=warnings
        )

    def shrunk(values, prior):
        return (float(values.sum()) + 3 * prior) / (len(values) + 3)

    eh = shrunk(home.home_goals, lh) * shrunk(away.home_goals, lh) / lh
    ea = shrunk(away.away_goals, la) * shrunk(home.away_goals, la) / la
    if not (0 < eh <= 8 and 0 < ea <= 8):
        return Prediction(
            **base,
            available=False,
            reason="Parámetros fuera del dominio validado (0, 8].",
            warnings=warnings,
        )
    # Adaptive grid leaves <2e-12 probability mass outside its range.
    maximum = int(max(poisson.ppf(1 - 1e-12, eh), poisson.ppf(1 - 1e-12, ea)))
    axis = np.arange(maximum + 1)
    matrix = np.outer(poisson.pmf(axis, eh), poisson.pmf(axis, ea))
    matrix /= matrix.sum()
    h, d, a = (
        float(np.tril(matrix, -1).sum()),
        float(np.trace(matrix)),
        float(np.triu(matrix, 1).sum()),
    )
    over15, over25 = float(poisson.sf(1, eh + ea)), float(poisson.sf(2, eh + ea))
    btts = float((1 - np.exp(-eh)) * (1 - np.exp(-ea)))
    values = dict(
        home=h,
        draw=d,
        away=a,
        **{"1x": h + d, "x2": d + a, "12": h + a},
        over15=over15,
        over25=over25,
        under25=1 - over25,
        btts_yes=btts,
        btts_no=1 - btts,
    )
    scores = [
        {"home": int(i), "away": int(j), "probability": float(matrix[i, j])}
        for i, j in (
            np.unravel_index(k, matrix.shape) for k in np.argsort(matrix.ravel())[-5:][::-1]
        )
    ]
    return Prediction(
        **base,
        available=True,
        expected_goals={"home": eh, "away": ea},
        markets=[Market(code=k, label=LABELS[k], probability=v) for k, v in values.items()],
        scores=scores,
        warnings=warnings,
    )
