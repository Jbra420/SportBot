from typing import Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, Field

from app.schemas.domain import Source, StrictModel, Team

KeyKind = Literal["forma", "duelos", "goles", "contexto"]


class AIKey(BaseModel):
    """Shape Gemini must return (validated again locally)."""

    titulo: str = Field(description="Título corto de la clave, máximo 8 palabras")
    texto: str = Field(description="Una o dos frases descriptivas basadas solo en los datos")
    tipo: KeyKind
    refs: list[str] = Field(
        min_length=1, description="Identificadores de partidos que la respaldan, p. ej. P1"
    )


class AIReading(BaseModel):
    titular: str = Field(description="Una frase que resume la comparación, sin pronosticar")
    claves: list[AIKey] = Field(min_length=3, max_length=6)
    limitacion: str = Field(description="Límite principal de esta muestra de datos")


class ReadingKey(StrictModel):
    title: str
    text: str
    kind: KeyKind
    refs: list[str]
    game_ids: list[UUID]


class ReadingTokens(StrictModel):
    prompt: int
    output: int


class MatchupReading(StrictModel):
    id: UUID
    version: Literal["1.0.0"] = "1.0.0"
    prompt_version: str
    created_at: AwareDatetime
    as_of: AwareDatetime
    model: str
    reused: bool
    ai_generated: Literal[True] = True
    home: Team
    away: Team
    fingerprint: str
    headline: str
    keys: list[ReadingKey]
    limitation: str
    discarded: int
    discarded_reasons: list[str]
    tokens: ReadingTokens
    sources: list[Source]
    demo: bool
