from datetime import timedelta

import pytest

from app.predictions.evaluation import metrics, temporal_backtest
from app.predictions.football.poisson import predict


def test_poisson_coherent_and_complements(service, upcoming):
    prediction = predict(upcoming, service.store.games(True))
    assert prediction.available, prediction.reason
    p = {m.code: m.probability for m in prediction.markets}
    assert sum(p[k] for k in ("home", "draw", "away")) == pytest.approx(1, abs=1e-10)
    assert p["over25"] + p["under25"] == pytest.approx(1)
    assert p["btts_yes"] + p["btts_no"] == pytest.approx(1)
    assert p["1x"] == pytest.approx(p["home"] + p["draw"])
    assert p["over15"] >= p["over25"]
    assert all(0 <= m.probability <= 1 for m in prediction.markets)


def test_abstains_without_history(upcoming):
    result = predict(upcoming, [])
    assert result.available is False and result.markets == []
    assert "insuficiente" in result.reason


def test_no_future_leakage(service, upcoming):
    history = service.store.games(True)
    original = predict(upcoming, history, cutoff=upcoming.starts_at)
    future = history[0].model_copy(deep=True)
    future.starts_at = upcoming.starts_at + timedelta(days=1)
    future.finished_at = future.starts_at + timedelta(hours=2)
    future.regulation_home, future.regulation_away = 100, 0
    with_future = predict(upcoming, history + [future], cutoff=upcoming.starts_at)
    assert original.expected_goals == with_future.expected_goals
    assert original.snapshot == with_future.snapshot
    assert all(row["starts_at"] < upcoming.starts_at.isoformat() for row in original.snapshot)


def test_finalization_must_precede_cutoff(service, upcoming):
    rows = [g.model_copy(deep=True) for g in service.store.games(True)]
    for row in rows:
        row.finished_at = upcoming.starts_at + timedelta(days=1)
    assert predict(upcoming, rows).available is False


def test_evaluation_known_values():
    result = metrics([[1, 0, 0], [0, 1, 0]], [0, 1])
    assert result["brier_score"] == 0 and result["log_loss"] == 0
    assert metrics([], [])["brier_score"] is None
    assert metrics([[0.2, 0.4, 0.4]], [0])["brier_score"] == pytest.approx(0.96)


def test_temporal_backtest_synthetic_dataset(service):
    # Reduced to one league to keep the test fast while evaluating real expanding windows.
    competition = service.competitions()[0].id
    games = [g for g in service.store.games(True) if g.competition.id == competition]
    result = temporal_backtest(games)
    assert result["observations"] > 30
    assert result["brier_score"] >= 0 and result["log_loss"] >= 0
    assert result["calibration"]
