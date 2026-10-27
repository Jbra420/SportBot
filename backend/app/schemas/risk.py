from typing import Any, Literal
from uuid import UUID

from pydantic import AwareDatetime, Field, model_validator

from app.schemas.domain import Source, StrictModel


class RiskSelection(StrictModel):
    game_id: UUID
    market: str = Field(min_length=1, max_length=50)


class RiskInput(StrictModel):
    selections: list[RiskSelection] = Field(min_length=1, max_length=4)

    @model_validator(mode="after")
    def unique_selections(self):
        if len({(s.game_id, s.market) for s in self.selections}) != len(self.selections):
            raise ValueError("No repitas selecciones")
        return self


class RiskEvidence(StrictModel):
    league_games: int
    home_at_home: int
    away_at_away: int
    first_event_at: AwareDatetime | None
    last_event_at: AwareDatetime | None
    latest_observed_at: AwareDatetime | None
    age_days: int | None
    coverage: dict[str, Any]
    scope: str


class RiskValidation(StrictModel):
    status: Literal["experimental"] = "experimental"
    message: str = "Experimental / validación insuficiente. No hay calibración real validada."
    observations: int
    brier_score: float | None
    log_loss: float | None
    demo: bool


class RiskReport(StrictModel):
    id: UUID
    risk_version: str
    game_id: UUID
    event: str
    market: str
    label: str
    rules: str
    assessed_at: AwareDatetime
    prediction_id: UUID | None
    model: str
    model_version: str
    prediction_created_at: AwareDatetime | None
    available: bool
    reason: str | None
    probability: float | None
    failure_probability: float | None
    fair_odds: float | None
    odds_basis: str
    uncertainty: str
    evidence: RiskEvidence
    validation: RiskValidation
    observed_for: list[str]
    observed_against: list[str]
    limitations: list[str]
    sources: list[Source]
    demo: bool


class RiskComparison(StrictModel):
    items: list[RiskReport]
    comparable: bool
    comparison_message: str
    joint_probability: None = None
    joint_fair_odds: None = None
    warnings: list[str]
