from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import JSON, DateTime, Float, ForeignKey, Integer, String, UniqueConstraint, Uuid
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def now() -> datetime:
    return datetime.now(UTC)


def uid() -> str:
    return str(uuid4())


class Base(DeclarativeBase):
    pass


class Entity(Base):
    """Typed canonical catalog, including sport/country/season/team identities."""

    __tablename__ = "catalog_entities"
    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True)
    kind: Mapped[str] = mapped_column(String, index=True)
    payload: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class ExternalID(Base):
    __tablename__ = "external_ids"
    __table_args__ = (UniqueConstraint("provider", "kind", "external_id"),)
    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=uid)
    provider: Mapped[str] = mapped_column(String)
    kind: Mapped[str] = mapped_column(String)
    external_id: Mapped[str] = mapped_column(String)
    entity_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("catalog_entities.id"), index=True
    )


class GameRecord(Base):
    __tablename__ = "games"
    id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("catalog_entities.id"), primary_key=True
    )
    competition_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("catalog_entities.id"), index=True
    )
    home_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("catalog_entities.id"), index=True
    )
    away_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("catalog_entities.id"), index=True
    )
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    status: Mapped[str] = mapped_column(String, index=True)
    provider: Mapped[str] = mapped_column(String, index=True)
    payload: Mapped[dict] = mapped_column(JSON)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class DetailRecord(Base):
    __tablename__ = "game_details"
    __table_args__ = (UniqueConstraint("game_id", "kind"),)
    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=uid)
    game_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), ForeignKey("games.id"), index=True)
    kind: Mapped[str] = mapped_column(String)
    payload: Mapped[dict] = mapped_column(JSON)


class PredictionRun(Base):
    __tablename__ = "prediction_runs"
    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True)
    game_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), ForeignKey("games.id"), index=True)
    fingerprint: Mapped[str] = mapped_column(String, unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, index=True)
    payload: Mapped[dict] = mapped_column(JSON)


class PredictionResult(Base):
    __tablename__ = "prediction_results"
    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=uid)
    run_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("prediction_runs.id"), unique=True
    )
    payload: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class RiskAssessment(Base):
    __tablename__ = "risk_assessments"
    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True)
    prediction_id: Mapped[str | None] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("prediction_runs.id"), index=True
    )
    method_version: Mapped[str] = mapped_column(String)
    payload: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class MatchupReadingRecord(Base):
    """AI readings are append-only: same data fingerprint is reused, never edited."""

    __tablename__ = "matchup_readings"
    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True)
    home_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    away_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), index=True)
    fingerprint: Mapped[str] = mapped_column(String, index=True)
    method_version: Mapped[str] = mapped_column(String)
    payload: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class CacheEntry(Base):
    __tablename__ = "provider_cache"
    key: Mapped[str] = mapped_column(String, primary_key=True)
    payload: Mapped[dict] = mapped_column(JSON)
    expires_at: Mapped[float] = mapped_column(Float)


class SyncRun(Base):
    __tablename__ = "sync_runs"
    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=uid)
    kind: Mapped[str] = mapped_column(String)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    processed: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String, default="running")
    error: Mapped[str | None] = mapped_column(String)
    next_run_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Budget(Base):
    __tablename__ = "usage_budgets"
    key: Mapped[str] = mapped_column(String, primary_key=True)
    used: Mapped[int] = mapped_column(Integer, default=0)


class ChatThread(Base):
    __tablename__ = "chat_threads"
    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=uid)
    owner_id: Mapped[str] = mapped_column(String, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class ChatMessage(Base):
    __tablename__ = "chat_messages"
    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=uid)
    thread_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("chat_threads.id"), index=True
    )
    role: Mapped[str] = mapped_column(String)
    content: Mapped[str] = mapped_column(String)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
