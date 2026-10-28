from typing import Literal
from uuid import UUID

from pydantic import AwareDatetime, Field, field_validator

from app.schemas.analysis import Performance
from app.schemas.domain import Competition, Source, StrictModel, Team

Metric = Literal["goals_for", "goals_against", "total_goals"]
Sample = Literal["last5", "last10", "last20", "season"]
Venue = Literal["overall", "home", "away"]


class ExplorerFilters(StrictModel):
    team: UUID
    season: int | None = Field(default=None, ge=2000, le=2100)
    metric: Metric = "total_goals"
    sample: Sample = "last10"
    venue: Venue = "overall"
    threshold: float = Field(default=2.5, ge=0.5, le=9.5)
    compare_team: UUID | None = None
    compare_venue: Venue = "overall"

    @field_validator("threshold")
    @classmethod
    def half_goal_line(cls, value):
        if value not in {n + 0.5 for n in range(10)}:
            raise ValueError("Usa un umbral de media unidad: 0.5, 1.5, …, 9.5")
        return value


class MetricPoint(StrictModel):
    game_id: UUID
    starts_at: AwareDatetime
    time_precision: Literal["exact", "date"]
    opponent: Team
    venue: Literal["home", "away"]
    goals_for: int
    goals_against: int
    value: int
    above: bool
    source: Source


class ExcludedResult(StrictModel):
    game_id: UUID
    starts_at: AwareDatetime
    time_precision: Literal["exact", "date"]
    reason: str


class MetricSample(StrictModel):
    team: Team
    venue: Venue
    requested_size: int | None
    available_finished: int
    selected_games: int
    excluded_games: int
    unavailable_observations: int
    n: int
    mean: float | None
    median: float | None
    minimum: int | None
    maximum: int | None
    above_count: int
    below_count: int
    observed_above_rate: float | None
    performance: Performance
    season_performance: Performance
    points: list[MetricPoint]
    excluded: list[ExcludedResult]


class ExplorerReport(StrictModel):
    version: Literal["1.0.0"] = "1.0.0"
    kind: Literal["observed_performance"] = "observed_performance"
    competition: Competition
    season: int
    filters: ExplorerFilters
    generated_at: AwareDatetime
    as_of: AwareDatetime
    metric_label: str
    threshold_rule: str
    primary: MetricSample
    comparison: MetricSample | None
    sources: list[Source]
    limitations: list[str]
    demo: bool
