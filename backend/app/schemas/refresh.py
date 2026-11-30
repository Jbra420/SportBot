from typing import Literal
from uuid import UUID

from pydantic import AwareDatetime

from app.schemas.domain import StrictModel


class RefreshTeam(StrictModel):
    team_id: UUID
    name: str
    status: Literal["updated", "cached", "unlinked", "error"]
    message: str
    observed_at: AwareDatetime | None = None
    games_saved: int = 0
    already_stored: int = 0
    skipped: list[str] = []


class RefreshHeadToHead(StrictModel):
    status: Literal["updated", "cached", "no_reference", "skipped", "error"]
    message: str
    observed_at: AwareDatetime | None = None
    games_saved: int = 0
    already_stored: int = 0


class RefreshReport(StrictModel):
    provider: Literal["football-data"] = "football-data"
    teams: list[RefreshTeam]
    head_to_head: RefreshHeadToHead
    requests_used: int
    daily_budget: int
    cache_hours: int
    finished_at: AwareDatetime


class ProviderStatus(StrictModel):
    provider: Literal["football-data"] = "football-data"
    available: bool
    message: str
    linked_teams: int
    daily_budget: int
    used_today: int
    cache_hours: int


class AIStatus(StrictModel):
    provider: Literal["gemini"] = "gemini"
    available: bool
    message: str
    model: str
    day: str
    requests_used: int
    requests_limit: int
    requests_per_minute: int
    tokens_used: int
    tokens_limit: int
    remote_exhausted: bool
    resets_at: AwareDatetime
