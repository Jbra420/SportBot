import pytest
from pydantic import ValidationError

from app.schemas.domain import AccumulatorInput
from app.services.accumulators import analyze_accumulator


def test_decimal_odds_and_correlated_selections(service, upcoming):
    data = AccumulatorInput(
        selections=[
            {"game_id": upcoming.id, "market": "home", "odds": 2},
            {"game_id": upcoming.id, "market": "over25", "odds": 1.5},
        ],
        stake=10,
    )
    result = analyze_accumulator(data, service)
    assert result.total_odds == 3 and result.gross_return == 30 and result.net_profit == 20
    assert result.joint_probability is None
    assert "correlacionadas" in result.warnings[0]
    assert result.selections[0]["implied_probability"] == 0.5
    assert result.selections[0]["theoretical_ev_per_unit"] == pytest.approx(
        result.selections[0]["model_probability"] * 2 - 1
    )


@pytest.mark.parametrize("odds", [0, 1, -2, float("nan"), float("inf")])
def test_rejects_bad_odds(upcoming, odds):
    with pytest.raises(ValidationError):
        AccumulatorInput(
            selections=[{"game_id": upcoming.id, "market": "home", "odds": odds}], stake=10
        )


def test_rejects_duplicates(upcoming):
    selection = {"game_id": upcoming.id, "market": "home", "odds": 2}
    with pytest.raises(ValidationError):
        AccumulatorInput(selections=[selection, selection], stake=10)
