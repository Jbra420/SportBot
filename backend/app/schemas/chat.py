from typing import Literal
from uuid import UUID

from pydantic import AwareDatetime, Field, model_validator

from app.schemas.domain import Source, StrictModel
from app.schemas.explorer import ExplorerFilters


class LocalQuery(StrictModel):
    action: Literal["catalog", "games_today", "coverage", "method", "performance"]
    competition_id: UUID | None = None
    filters: ExplorerFilters | None = None

    @model_validator(mode="after")
    def performance_scope(self):
        if self.action == "performance" and (self.competition_id is None or self.filters is None):
            raise ValueError("El informe de rendimiento requiere competición y filtros")
        return self


class ChatInput(StrictModel):
    message: str = Field(min_length=1, max_length=2000)
    thread_id: UUID | None = None
    local_query: LocalQuery | None = None


class ChatOutput(StrictModel):
    thread_id: UUID
    message: str
    sources: list[Source]
    tool_calls: int
    updated_at: AwareDatetime
    mode: Literal["local", "openai", "gemini"] = "openai"
