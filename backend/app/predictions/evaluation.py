import numpy as np

from app.predictions.football.poisson import predict


def metrics(probabilities: list[list[float]], outcomes: list[int]) -> dict:
    if not outcomes:
        return {
            "observations": 0,
            "brier_score": None,
            "log_loss": None,
            "calibration": [],
            "message": "Aún no hay predicciones previas al inicio con resultado evaluable.",
        }
    p = np.asarray(probabilities)
    y = np.eye(3)[outcomes]
    calibration = []
    if len(outcomes) >= 30:
        for low in np.arange(0, 1, 0.1):
            mask = (p.ravel() >= low) & (p.ravel() < low + 0.1 + (1e-9 if low > 0.89 else 0))
            if mask.sum() >= 5:
                calibration.append(
                    {
                        "predicted": float(p.ravel()[mask].mean()),
                        "observed": float(y.ravel()[mask].mean()),
                        "count": int(mask.sum()),
                    }
                )
    return {
        "observations": len(outcomes),
        "brier_score": float(np.mean(np.sum((p - y) ** 2, axis=1))),
        "log_loss": float(-np.log(np.clip(p[np.arange(len(outcomes)), outcomes], 1e-15, 1)).mean()),
        "calibration": calibration,
        "message": "Brier multiclase sin dividir por número de clases; calibración desde 30 partidos.",
    }


def temporal_backtest(games: list) -> dict:
    """Expanding window: cutoff at kickoff, target result always excluded."""
    probabilities, outcomes = [], []
    for game in sorted(games, key=lambda g: g.starts_at):
        if game.regulation_home is None or game.regulation_away is None:
            continue
        prediction = predict(game, games, cutoff=game.starts_at)
        if prediction.available:
            markets = {m.code: m.probability for m in prediction.markets}
            probabilities.append([markets[k] for k in ("home", "draw", "away")])
            outcomes.append(
                0
                if game.regulation_home > game.regulation_away
                else 1
                if game.regulation_home == game.regulation_away
                else 2
            )
    return metrics(probabilities, outcomes)
