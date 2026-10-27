"""Reserved API-NBA adapter. No endpoints or basketball estimates are simulated.

Implement SportsProvider after validating current API-NBA documentation and coverage.
Basketball predictions will live under predictions/basketball with independent models.
"""


class APINBA:
    sport = "basketball"

    async def competitions(self):
        raise NotImplementedError("NBA: integración prevista para una fase posterior")

    async def games_by_date(self, day):
        raise NotImplementedError("NBA: integración prevista para una fase posterior")
