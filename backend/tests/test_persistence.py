import pytest
from sqlalchemy import select, update
from sqlalchemy.exc import DatabaseError

from app.core.errors import DomainError
from app.db.models import Budget, PredictionRun
from app.predictions.football.poisson import predict
from app.repositories.store import Store


def test_no_duplicate_game_or_identity(service, upcoming):
    before = len(service.store.games(True))
    service.store.save_game(upcoming)
    service.store.save_game(upcoming)
    assert len(service.store.games(True)) == before
    a = service.store.canonical_id("test-provider", "team", 55)
    assert a == service.store.canonical_id("test-provider", "team", 55)


def test_predictions_are_idempotent_versioned_and_persistent(service, upcoming):
    prediction = predict(upcoming, service.store.games(True))
    first = service.store.save_prediction(prediction)
    second = service.store.save_prediction(predict(upcoming, service.store.games(True)))
    assert first.id == second.id
    changed = prediction.model_copy(deep=True)
    from uuid import uuid4

    changed.id = uuid4()
    changed.version = "1.0.1-test"
    new = service.store.save_prediction(changed)
    assert new.id != first.id
    assert Store(service.store.sessions).latest_prediction(upcoming.id, True) is not None
    with service.store.sessions() as db:
        stored = db.get(PredictionRun, str(first.id))
        assert stored.payload["version"] == "1.1.0"


def test_database_rejects_prediction_update(service):
    with pytest.raises(DatabaseError), service.store.sessions.begin() as db:
        db.execute(update(PredictionRun).values(payload={"tampered": True}))


def test_budget_never_exceeds_limit(service):
    key = "test:budget"
    service.store.reserve_budget(key, 3, 4)
    with pytest.raises(DomainError):
        service.store.reserve_budget(key, 2, 4)
    with service.store.sessions() as db:
        assert db.scalar(select(Budget.used).where(Budget.key == key)) == 3


def test_form_excludes_target_and_future(service, upcoming):
    form = service.form(upcoming.id, limit=10)
    assert len(form["home"]["recent"]) == 10
    for side in ("home", "away"):
        assert all(
            g["id"] != str(upcoming.id) and g["starts_at"] < upcoming.starts_at.isoformat()
            for g in form[side]["recent"]
        )


def test_demo_and_live_are_separate(service, upcoming):
    with pytest.raises(DomainError):
        service.store.game(upcoming.id, False)
    assert service.store.games(False) == []


def test_verified_cross_provider_correspondence(service):
    identity = service.store.canonical_id("provider-one", "team", "verified-1")
    service.store.bind_external_id("provider-two", "team", "verified-2", identity)
    assert service.store.canonical_id("provider-two", "team", "verified-2") == identity
    other = service.store.canonical_id("provider-one", "team", "other-team")
    with pytest.raises(DomainError, match="otra entidad"):
        service.store.bind_external_id("provider-two", "team", "verified-2", other)


def test_concurrent_ingest_is_atomic_without_duplicates(service, upcoming):
    from concurrent.futures import ThreadPoolExecutor
    from uuid import uuid4

    game = upcoming.model_copy(update={"id": uuid4()})
    before = len(service.store.games(True))

    def write(_):
        service.store.save_game(game)
        return service.store.canonical_id("concurrent-provider", "team", "same-id")

    with ThreadPoolExecutor(max_workers=4) as pool:
        identities = list(pool.map(write, range(8)))
    assert len(set(identities)) == 1
    assert len(service.store.games(True)) == before + 1
