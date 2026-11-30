import hashlib
import json
import time
from datetime import UTC, datetime, timedelta
from datetime import time as day_time
from uuid import NAMESPACE_URL, UUID, uuid5
from zoneinfo import ZoneInfo

from sqlalchemy import func, or_, select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.exc import IntegrityError

from app.core.errors import DomainError
from app.db.models import (
    Budget,
    CacheEntry,
    DetailRecord,
    Entity,
    ExternalID,
    GameRecord,
    PredictionResult,
    PredictionRun,
    SyncRun,
    now,
    uid,
)
from app.schemas.domain import Competition, DetailBlock, Game, Prediction


class Store:
    def __init__(self, sessions):
        self.sessions = sessions

    @staticmethod
    def _provider_filter(demo: bool):
        return GameRecord.provider == "demo" if demo else GameRecord.provider != "demo"

    @staticmethod
    def _insert(db, model, values):
        insert = pg_insert if db.get_bind().dialect.name == "postgresql" else sqlite_insert
        return insert(model).values(**values)

    def _upsert(self, db, model, values, keys):
        statement = self._insert(db, model, values)
        db.execute(
            statement.on_conflict_do_update(
                index_elements=keys,
                set_={
                    name: getattr(statement.excluded, name)
                    for name in values
                    if name not in {*keys, "id", "created_at"}
                },
            )
        )

    def bind_external_id(self, provider: str, kind: str, external_id: str, entity_id: UUID):
        """Explicit verified correspondence before ingesting an additional provider.

        Never merge by a team name. Existing conflicting links require a reviewed
        migration of references; this operation refuses to overwrite them.
        """
        with self.sessions.begin() as db:
            entity = db.get(Entity, str(entity_id))
            if entity is None or entity.kind != kind:
                raise DomainError("Entidad canónica inexistente o de otro tipo", 422)
            row = db.scalar(
                select(ExternalID).where(
                    ExternalID.provider == provider,
                    ExternalID.kind == kind,
                    ExternalID.external_id == external_id,
                )
            )
            if row and row.entity_id != str(entity_id):
                raise DomainError("El identificador ya está vinculado a otra entidad", 409)
            if not row:
                db.add(
                    ExternalID(
                        provider=provider,
                        kind=kind,
                        external_id=external_id,
                        entity_id=str(entity_id),
                    )
                )

    def external_id_for(self, provider: str, kind: str, entity_id: UUID) -> str | None:
        """Reverse lookup of a verified link: canonical entity -> provider ID."""
        with self.sessions() as db:
            return db.scalar(
                select(ExternalID.external_id).where(
                    ExternalID.provider == provider,
                    ExternalID.kind == kind,
                    ExternalID.entity_id == str(entity_id),
                )
            )

    def linked_entity(self, provider: str, kind: str, external_id: str | int) -> UUID | None:
        """Existing link only; unlike canonical_id it never creates an identity."""
        with self.sessions() as db:
            found = db.scalar(
                select(ExternalID.entity_id).where(
                    ExternalID.provider == provider,
                    ExternalID.kind == kind,
                    ExternalID.external_id == str(external_id),
                )
            )
            return UUID(found) if found else None

    def game_between_on(self, home_id: UUID, away_id: UUID, day) -> Game | None:
        """A stored real game with the same verified teams and calendar day, any source."""
        start = datetime.combine(day, datetime.min.time(), tzinfo=UTC)
        with self.sessions() as db:
            row = db.scalar(
                select(GameRecord).where(
                    GameRecord.provider != "demo",
                    GameRecord.home_id == str(home_id),
                    GameRecord.away_id == str(away_id),
                    GameRecord.starts_at >= start - timedelta(hours=14),
                    GameRecord.starts_at < start + timedelta(hours=38),
                )
            )
            return Game.model_validate(row.payload) if row else None  # dedupe only

    def canonical_id(self, provider: str, kind: str, external_id: str | int) -> UUID:
        with self.sessions.begin() as db:
            found = db.scalar(
                select(ExternalID).where(
                    ExternalID.provider == provider,
                    ExternalID.kind == kind,
                    ExternalID.external_id == str(external_id),
                )
            )
            if found:
                return UUID(found.entity_id)
            identity = str(uuid5(NAMESPACE_URL, f"sportbot:{provider}:{kind}:{external_id}"))
            db.execute(
                self._insert(
                    db, Entity, {"id": identity, "kind": kind, "payload": {}}
                ).on_conflict_do_nothing(index_elements=["id"])
            )
            db.execute(
                self._insert(
                    db,
                    ExternalID,
                    {
                        "provider": provider,
                        "kind": kind,
                        "external_id": str(external_id),
                        "entity_id": identity,
                    },
                ).on_conflict_do_nothing(index_elements=["provider", "kind", "external_id"])
            )
            linked = db.scalar(
                select(ExternalID.entity_id).where(
                    ExternalID.provider == provider,
                    ExternalID.kind == kind,
                    ExternalID.external_id == str(external_id),
                )
            )
            return UUID(linked)

    def set_team_crest(self, identity: str, crest: str) -> bool:
        """Attach a verified provider crest to an existing canonical team."""
        with self.sessions.begin() as db:
            entity = db.get(Entity, str(identity))
            if entity is None or entity.kind != "team":
                return False
            entity.payload = {**(entity.payload or {}), "crest": crest}
            entity.updated_at = now()
        self._crest_cache = None
        return True

    def save_entity(self, identity: str, kind: str, payload: dict):
        with self.sessions.begin() as db:
            self._upsert(
                db,
                Entity,
                {"id": identity, "kind": kind, "payload": payload, "updated_at": now()},
                ["id"],
            )

    def save_competition(self, competition: Competition):
        self.save_entity(str(competition.id), "competition", competition.model_dump(mode="json"))

    def competitions(self, demo: bool) -> list[Competition]:
        with self.sessions() as db:
            return [
                Competition.model_validate(r.payload)
                for r in db.scalars(select(Entity).where(Entity.kind == "competition"))
                if r.payload and r.payload.get("demo") == demo
            ]

    def competition(self, identity, demo: bool) -> Competition:
        with self.sessions() as db:
            row = db.get(Entity, str(identity))
            if (
                row is None
                or row.kind != "competition"
                or not row.payload
                or row.payload.get("demo") != demo
            ):
                raise DomainError("Competición no encontrada", 404, "not_found")
            return Competition.model_validate(row.payload)

    def query_competitions(self, demo: bool, *, country=None, search=None, page=1, page_size=50):
        conditions = [Entity.kind == "competition", Entity.payload["demo"].as_boolean() == demo]
        if country:
            conditions.append(Entity.payload["country"].as_string() == country)
        if search:
            pattern = search.lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
            names = Entity.payload["name"].as_string() + " " + Entity.payload["country"].as_string()
            conditions.append(func.lower(names).like(f"%{pattern}%", escape="\\"))
        with self.sessions() as db:
            total = db.scalar(select(func.count()).select_from(Entity).where(*conditions))
            rows = db.scalars(
                select(Entity)
                .where(*conditions)
                .order_by(Entity.payload["name"].as_string(), Entity.id)
                .offset((page - 1) * page_size)
                .limit(page_size)
            )
            return [Competition.model_validate(row.payload) for row in rows], total

    def competition_seasons(self, identity, demo: bool) -> list[int]:
        competition = self.competition(identity, demo)
        with self.sessions() as db:
            seasons = db.scalars(
                select(GameRecord.payload["competition"]["season"].as_integer())
                .where(
                    GameRecord.competition_id == str(identity),
                    self._provider_filter(demo),
                )
                .distinct()
            )
            return sorted({competition.season, *seasons}, reverse=True)

    def competition_games(self, identity, season: int, demo: bool) -> list[Game]:
        with self.sessions() as db:
            return [
                self._game(row.payload)
                for row in db.scalars(
                    select(GameRecord)
                    .where(
                        GameRecord.competition_id == str(identity),
                        self._provider_filter(demo),
                        GameRecord.payload["competition"]["season"].as_integer() == season,
                    )
                    .order_by(GameRecord.starts_at, GameRecord.id)
                )
            ]

    def competition_details(
        self, identity, season: int, demo: bool
    ) -> list[tuple[str, DetailBlock]]:
        with self.sessions() as db:
            rows = db.execute(
                select(DetailRecord.kind, DetailRecord.payload)
                .join(GameRecord, DetailRecord.game_id == GameRecord.id)
                .where(
                    GameRecord.competition_id == str(identity),
                    self._provider_filter(demo),
                    GameRecord.payload["competition"]["season"].as_integer() == season,
                )
            )
            return [(kind, DetailBlock.model_validate(payload)) for kind, payload in rows]

    def team_crests(self) -> dict[str, str]:
        """Verified provider crest per canonical team (cached briefly per store)."""
        cached = getattr(self, "_crest_cache", None)
        if cached and cached[0] > time.monotonic():
            return cached[1]
        with self.sessions() as db:
            crests = {
                row.id: row.payload["crest"]
                for row in db.scalars(select(Entity).where(Entity.kind == "team"))
                if isinstance(row.payload, dict) and row.payload.get("crest")
            }
        self._crest_cache = (time.monotonic() + 30, crests)
        return crests

    def _game(self, payload: dict) -> Game:
        game = Game.model_validate(payload)
        crests = self.team_crests()
        updates = {}
        for side in ("home", "away"):
            team = getattr(game, side)
            if not team.crest and str(team.id) in crests:
                updates[side] = team.model_copy(update={"crest": crests[str(team.id)]})
        return game.model_copy(update=updates) if updates else game

    def save_game(self, game: Game):
        self.save_competition(game.competition)
        crests = self.team_crests()
        for team in (game.home, game.away):
            payload = team.model_dump(mode="json")
            # A source without crests never erases a verified one.
            if not payload.get("crest") and str(team.id) in crests:
                payload["crest"] = crests[str(team.id)]
            self.save_entity(str(team.id), "team", payload)
        self._crest_cache = None
        self.save_entity(str(game.id), "game", {})
        with self.sessions.begin() as db:
            values = dict(
                competition_id=str(game.competition.id),
                home_id=str(game.home.id),
                away_id=str(game.away.id),
                starts_at=game.starts_at,
                status=game.status,
                provider="demo" if game.source.demo else game.source.id.split(":", 1)[0],
                payload=game.model_dump(mode="json"),
                updated_at=now(),
            )
            self._upsert(db, GameRecord, {"id": str(game.id), **values}, ["id"])

    def games(self, demo: bool) -> list[Game]:
        with self.sessions() as db:
            return [
                self._game(row.payload)
                for row in db.scalars(
                    select(GameRecord)
                    .where(self._provider_filter(demo))
                    .order_by(GameRecord.starts_at)
                )
            ]

    def team_games(self, demo: bool, team_ids=None) -> list[Game]:
        conditions = [
            self._provider_filter(demo),
            GameRecord.payload["sport"].as_string() == "football",
        ]
        if team_ids is not None:
            ids = [str(identity) for identity in team_ids]
            conditions.append(or_(GameRecord.home_id.in_(ids), GameRecord.away_id.in_(ids)))
        with self.sessions() as db:
            return [
                self._game(row.payload)
                for row in db.scalars(
                    select(GameRecord)
                    .where(*conditions)
                    .order_by(GameRecord.starts_at.desc(), GameRecord.id.desc())
                )
            ]

    def details_for_games(self, game_ids):
        with self.sessions() as db:
            rows = db.execute(
                select(DetailRecord.game_id, DetailRecord.kind, DetailRecord.payload).where(
                    DetailRecord.game_id.in_([str(identity) for identity in game_ids])
                )
            )
            return [
                (identity, kind, DetailBlock.model_validate(payload))
                for identity, kind, payload in rows
            ]

    def game(self, identity: UUID | str, demo: bool) -> Game:
        with self.sessions() as db:
            row = db.get(GameRecord, str(identity))
            if not row or row.payload["source"]["demo"] != demo:
                raise DomainError("Partido no encontrado", 404, "not_found")
            return self._game(row.payload)

    def save_detail(self, game_id: UUID, kind: str, detail: DetailBlock):
        with self.sessions.begin() as db:
            self._upsert(
                db,
                DetailRecord,
                {
                    "id": uid(),
                    "game_id": str(game_id),
                    "kind": kind,
                    "payload": detail.model_dump(mode="json"),
                },
                ["game_id", "kind"],
            )

    def detail(self, game: Game, kind: str) -> DetailBlock:
        with self.sessions() as db:
            row = db.scalar(
                select(DetailRecord).where(
                    DetailRecord.game_id == str(game.id), DetailRecord.kind == kind
                )
            )
            return (
                DetailBlock.model_validate(row.payload)
                if row
                else DetailBlock(
                    items=[],
                    available=False,
                    message="Sin datos sincronizados para esta sección.",
                    source=game.source,
                )
            )

    def save_prediction(self, prediction: Prediction) -> Prediction:
        # Timestamp and generated id do not change the identity of the model's inputs.
        content = prediction.model_dump(mode="json", exclude={"id", "created_at"})
        content["parameters"] = {k: v for k, v in content["parameters"].items() if k != "cutoff"}
        fingerprint = hashlib.sha256(json.dumps(content, sort_keys=True).encode()).hexdigest()
        try:
            with self.sessions.begin() as db:
                previous = db.scalar(
                    select(PredictionRun).where(PredictionRun.fingerprint == fingerprint)
                )
                if previous:
                    return Prediction.model_validate(previous.payload)
                db.add(
                    PredictionRun(
                        id=str(prediction.id),
                        game_id=str(prediction.game_id),
                        fingerprint=fingerprint,
                        created_at=prediction.created_at,
                        payload=prediction.model_dump(mode="json"),
                    )
                )
        except IntegrityError:
            with self.sessions() as db:
                existing = db.scalar(
                    select(PredictionRun).where(PredictionRun.fingerprint == fingerprint)
                )
                if existing:
                    return Prediction.model_validate(existing.payload)
            raise
        return prediction

    def history(self, demo: bool) -> list[Prediction]:
        with self.sessions() as db:
            return [
                Prediction.model_validate(row.payload)
                for row in db.scalars(
                    select(PredictionRun).order_by(PredictionRun.created_at.desc())
                )
                if row.payload["demo"] == demo
            ]

    def latest_prediction(self, game_id: UUID, demo: bool) -> Prediction | None:
        with self.sessions() as db:
            row = db.scalar(
                select(PredictionRun)
                .where(
                    PredictionRun.game_id == str(game_id),
                    PredictionRun.payload["demo"].as_boolean() == demo,
                )
                .order_by(PredictionRun.created_at.desc(), PredictionRun.id.desc())
                .limit(1)
            )
            return Prediction.model_validate(row.payload) if row else None

    def query_games(
        self,
        demo: bool,
        zone: ZoneInfo,
        *,
        day=None,
        competition=None,
        country=None,
        search=None,
        status=None,
        sport="football",
        page=1,
        page_size=50,
        season=None,
        team=None,
        after=None,
        before=None,
        descending=False,
    ):
        conditions = [
            self._provider_filter(demo),
            GameRecord.payload["sport"].as_string() == sport,
        ]
        if day:
            start = datetime.combine(day, day_time(), zone)
            conditions.extend(
                [
                    GameRecord.starts_at >= start.astimezone(UTC),
                    GameRecord.starts_at < (start + timedelta(days=1)).astimezone(UTC),
                ]
            )
        if competition:
            conditions.append(GameRecord.competition_id == str(competition))
        if season is not None:
            conditions.append(GameRecord.payload["competition"]["season"].as_integer() == season)
        if team:
            conditions.append(or_(GameRecord.home_id == str(team), GameRecord.away_id == str(team)))
        if after:
            conditions.append(GameRecord.starts_at > after)
        if before:
            conditions.append(GameRecord.starts_at <= before)
        if country:
            conditions.append(GameRecord.payload["competition"]["country"].as_string() == country)
        if search:
            # Literal substring: %, _ and backslash are not wildcard syntax for callers.
            pattern = search.lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
            names = (
                GameRecord.payload["home"]["name"].as_string()
                + " "
                + GameRecord.payload["away"]["name"].as_string()
            )
            conditions.append(func.lower(names).like(f"%{pattern}%", escape="\\"))
        if status:
            conditions.append(GameRecord.status == status)
        with self.sessions() as db:
            total = db.scalar(select(func.count()).select_from(GameRecord).where(*conditions))
            latest = db.scalar(
                select(func.max(GameRecord.payload["source"]["updated_at"].as_string())).where(
                    *conditions
                )
            )
            rows = db.scalars(
                select(GameRecord)
                .where(*conditions)
                .order_by(
                    GameRecord.starts_at.desc() if descending else GameRecord.starts_at,
                    GameRecord.id,
                )
                .offset((page - 1) * page_size)
                .limit(page_size)
            )
            return (
                list(self._game(row.payload) for row in rows),
                total,
                datetime.fromisoformat(latest) if latest else None,
            )

    def save_result(self, run_id: UUID, payload: dict):
        with self.sessions.begin() as db:
            db.execute(
                self._insert(
                    db, PredictionResult, {"run_id": str(run_id), "payload": payload}
                ).on_conflict_do_nothing(index_elements=["run_id"])
            )

    def result(self, run_id: UUID) -> dict | None:
        with self.sessions() as db:
            row = db.scalar(select(PredictionResult).where(PredictionResult.run_id == str(run_id)))
            return row.payload if row else None

    def cache_get(self, key: str) -> dict | None:
        with self.sessions() as db:
            row = db.get(CacheEntry, key)
            return row.payload if row and row.expires_at > time.time() else None

    def cache_set(self, key: str, payload: dict, ttl: int):
        with self.sessions.begin() as db:
            self._upsert(
                db,
                CacheEntry,
                {"key": key, "payload": payload, "expires_at": time.time() + ttl},
                ["key"],
            )

    def reserve_budget(self, key: str, amount: int, limit: int):
        # Atomic increment. No read-modify-write race across requests/workers.
        with self.sessions.begin() as db:
            if db.get(Budget, key) is None:
                try:
                    with db.begin_nested():
                        db.add(Budget(key=key, used=0))
                        db.flush()
                except IntegrityError:
                    pass
            changed = db.execute(
                update(Budget)
                .where(Budget.key == key, Budget.used + amount <= limit)
                .values(used=Budget.used + amount)
            )
            if changed.rowcount != 1:
                raise DomainError("Presupuesto de solicitudes agotado", 429, "budget_exhausted")

    def add_usage(self, key: str, amount: int):
        """Unconditional atomic increment, for usage only known after a call (tokens)."""
        with self.sessions.begin() as db:
            if db.get(Budget, key) is None:
                try:
                    with db.begin_nested():
                        db.add(Budget(key=key, used=0))
                        db.flush()
                except IntegrityError:
                    pass
            db.execute(update(Budget).where(Budget.key == key).values(used=Budget.used + amount))

    def budget_used(self, key: str) -> int:
        with self.sessions() as db:
            row = db.get(Budget, key)
            return row.used if row else 0

    def linked_count(self, provider: str, kind: str) -> int:
        with self.sessions() as db:
            return db.scalar(
                select(func.count())
                .select_from(ExternalID)
                .where(ExternalID.provider == provider, ExternalID.kind == kind)
            )

    def start_sync(self, kind: str) -> str:
        with self.sessions.begin() as db:
            run = SyncRun(kind=kind)
            db.add(run)
            db.flush()
            return run.id

    def finish_sync(self, identity: str, processed: int, error: str | None = None):
        with self.sessions.begin() as db:
            row = db.get(SyncRun, identity)
            row.finished_at, row.processed = now(), processed
            row.status, row.error = ("failed" if error else "success"), error

    def sync_status(self) -> list[dict]:
        with self.sessions() as db:
            return [
                {
                    "id": r.id,
                    "kind": r.kind,
                    "started_at": r.started_at,
                    "finished_at": r.finished_at,
                    "processed": r.processed,
                    "status": r.status,
                    "error": r.error,
                    "next_run_at": r.next_run_at,
                }
                for r in db.scalars(select(SyncRun).order_by(SyncRun.started_at.desc()).limit(20))
            ]
