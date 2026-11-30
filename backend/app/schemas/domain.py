from datetime import datetime
from enum import StrEnum
from typing import Any, Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, field_validator, model_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class Status(StrEnum):
    scheduled = "scheduled"
    live = "live"
    finished = "finished"
    postponed = "postponed"
    cancelled = "cancelled"


class Source(StrictModel):
    id: str
    name: str
    url: str | None = None
    updated_at: AwareDatetime
    demo: bool


CREST_HOST = "https://crests.football-data.org/"


class Team(StrictModel):
    id: UUID
    name: str
    short_name: str
    color: str = "#3b82f6"
    external_id: int | None = None
    # Official crest served by the provider's CDN; never stored in the repository.
    crest: str | None = None

    @field_validator("crest")
    @classmethod
    def provider_crest_only(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if not value.startswith(CREST_HOST) or not value.lower().endswith((".png", ".svg")):
            return None
        return value


class Competition(StrictModel):
    id: UUID
    name: str
    country: str
    sport: str = "football"
    season: int
    external_id: int | None = None
    coverage: dict[str, Any] = Field(default_factory=dict)
    demo: bool


class Player(StrictModel):
    id: UUID
    name: str
    sport: str
    team_id: UUID | None = None
    external_id: str | None = None


class Game(StrictModel):
    id: UUID
    sport: str = "football"
    competition: Competition
    home: Team
    away: Team
    starts_at: AwareDatetime
    time_precision: Literal["exact", "date"] = "exact"
    status: Status
    home_score: int | None = Field(default=None, ge=0)
    away_score: int | None = Field(default=None, ge=0)
    elapsed: int | None = None
    venue: str | None = None
    external_id: int | None = None
    source: Source
    # Poisson uses regulation-time goals only, never extra-time or shootouts.
    regulation_home: int | None = Field(default=None, ge=0)
    regulation_away: int | None = Field(default=None, ge=0)
    finished_at: AwareDatetime | None = None

    @model_validator(mode="after")
    def distinct_teams(self):
        if self.home.id == self.away.id:
            raise ValueError("Un partido requiere dos equipos distintos")
        return self


class Page[T](BaseModel):
    items: list[T]
    total: int
    page: int = 1
    page_size: int = 50
    updated_at: datetime | None = None
    demo: bool


class DetailBlock(BaseModel):
    items: list[dict[str, Any]]
    available: bool
    message: str | None = None
    source: Source


class Market(StrictModel):
    code: str
    label: str
    probability: float = Field(ge=0, le=1)


class Prediction(StrictModel):
    id: UUID
    game_id: UUID
    model: str = "football-poisson"
    version: str = "1.0.0"
    created_at: AwareDatetime
    available: bool
    reason: str | None = None
    markets: list[Market] = Field(default_factory=list)
    expected_goals: dict[str, float] = Field(default_factory=dict)
    scores: list[dict[str, Any]] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    sources: list[Source]
    parameters: dict[str, Any] = Field(default_factory=dict)
    snapshot: list[dict[str, Any]] = Field(default_factory=list)
    demo: bool


class Selection(StrictModel):
    game_id: UUID
    market: str = Field(min_length=1, max_length=50)
    odds: float = Field(gt=1, le=1000)


class AccumulatorInput(StrictModel):
    selections: list[Selection] = Field(min_length=1, max_length=12)
    stake: float = Field(gt=0, le=100000)

    @model_validator(mode="after")
    def no_duplicates(self):
        keys = [(s.game_id, s.market) for s in self.selections]
        if len(keys) != len(set(keys)):
            raise ValueError("La misma selección no puede repetirse")
        return self


class AccumulatorResult(StrictModel):
    total_odds: float
    gross_return: float
    net_profit: float
    joint_probability: float | None = None
    joint_fair_odds: float | None = None
    selections: list[dict[str, Any]]
    warnings: list[str]
