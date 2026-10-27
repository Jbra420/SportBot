"""The sole business calculation of zero-margin model decimal odds."""

import math


def fair_decimal_odds(probability: float) -> float | None:
    if isinstance(probability, bool) or not math.isfinite(probability) or not 0 < probability < 1:
        return None
    odds = 1 / probability
    return odds if math.isfinite(odds) else None
