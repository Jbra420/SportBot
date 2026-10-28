from typing import Literal
from uuid import UUID

from pydantic import AwareDatetime

from app.schemas.domain import Competition, Source, StrictModel, Team


class FormResult(StrictModel):
    game_id: UUID
    starts_at: AwareDatetime
    time_precision: Literal["exact", "date"]
    opponent: str
    venue: Literal["home", "away"]
    result: Literal["win", "draw", "loss"]
    goals_for: int
    goals_against: int


class Performance(StrictModel):
    played: int
    wins: int
    draws: int
    losses: int
    goals_for: int
    goals_against: int
    goals_for_per_game: float | None
    goals_against_per_game: float | None
    clean_sheets: int
    scored_games: int
    form: list[FormResult]


class TeamPerformance(StrictModel):
    team: Team
    overall: Performance
    home: Performance
    away: Performance


class DatasetCounts(StrictModel):
    games: int
    teams: int
    finished: int
    scheduled_future: int
    scheduled_past: int
    live: int
    postponed: int
    cancelled: int
    usable_results: int
    missing_regulation: int
    unavailable_observations: int


class CoverageObservation(StrictModel):
    kind: Literal["statistics", "injuries", "lineups"]
    label: str
    provider_support: bool | None
    synced_games: int
    games_with_records: int


class CompetitionAnalysis(StrictModel):
    competition: Competition
    season: int
    available_seasons: list[int]
    generated_at: AwareDatetime
    as_of: AwareDatetime
    context_game_id: UUID | None
    window: int
    status: Literal["demo", "configuration_pending", "no_data", "historical", "stored_data"]
    message: str
    counts: DatasetCounts
    first_event_at: AwareDatetime | None
    last_event_at: AwareDatetime | None
    latest_observed_at: AwareDatetime | None
    goals_per_game: float | None
    teams: list[TeamPerformance]
    coverage: list[CoverageObservation]
    sources: list[Source]
    limitations: list[str]
    demo: bool
