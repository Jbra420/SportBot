from typing import Literal
from uuid import UUID

from pydantic import AwareDatetime, model_validator

from app.schemas.analysis import Performance
from app.schemas.domain import Competition, Game, Source, StrictModel, Team


class MatchupInput(StrictModel):
    home_team: UUID
    away_team: UUID

    @model_validator(mode="after")
    def distinct_teams(self):
        if self.home_team == self.away_team:
            raise ValueError("Elige dos equipos distintos")
        return self


class MatchupTeams(StrictModel):
    items: list[Team]
    updated_at: AwareDatetime | None
    demo: bool


class MissingMatchupResult(StrictModel):
    game_id: UUID
    reason: str


class MatchupTrend(StrictModel):
    key: Literal["over_1_5", "over_2_5", "both_score", "clean_sheet"]
    label: str
    count: int
    n: int
    frequency: float | None
    matching_game_ids: list[UUID]
    other_game_ids: list[UUID]


class MatchupInsight(StrictModel):
    kind: Literal["observation", "context", "limitation"]
    text: str
    game_ids: list[UUID]


class MatchupSample(StrictModel):
    requested_size: int | None
    selected_games: int
    performance: Performance
    games: list[Game]
    excluded: list[MissingMatchupResult]
    trends: list[MatchupTrend]


class MatchupTeam(StrictModel):
    team: Team
    recent: MatchupSample
    overall: Performance
    at_venue: Performance
    competitions: list[Competition]
    latest_result: Game | None
    latest_observed_at: AwareDatetime
    upcoming: list[Game]


class MatchupCoverage(StrictModel):
    kind: Literal["statistics", "injuries", "lineups"]
    label: str
    home_games_with_records: int
    away_games_with_records: int
    latest_observed_at: AwareDatetime | None


class MatchupReport(StrictModel):
    version: Literal["1.1.0"] = "1.1.0"
    as_of: AwareDatetime
    home: MatchupTeam
    away: MatchupTeam
    head_to_head: MatchupSample
    scheduled_meetings: list[Game]
    coverage: list[MatchupCoverage]
    sources: list[Source]
    summary: list[MatchupInsight]
    limitations: list[str]
    demo: bool
