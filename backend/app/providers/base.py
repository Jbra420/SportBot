from datetime import date
from typing import Protocol

from app.schemas.domain import Competition, Game


class SportsProvider(Protocol):
    sport: str

    async def competitions(self) -> list[Competition]: ...
    async def games_by_date(self, day: date) -> list[Game]: ...
