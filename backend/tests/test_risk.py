from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import select, update
from sqlalchemy.exc import DatabaseError

from app.ai.tools import execute
from app.core.config import Settings
from app.db.models import PredictionRun, RiskAssessment
from app.db.session import make_database
from app.main import create_app
from app.predictions.football.poisson import predict
from app.repositories.risk import get_report, save_reports
from app.repositories.store import Store
from app.schemas.risk import RiskInput
from app.services.odds import fair_decimal_odds
from app.services.risk import analyze_risk, compare_risks


@pytest.fixture
def risk_game(service, upcoming):
    game = upcoming.model_copy(update={"id": uuid4()})
    service.store.save_game(game)
    service.store.save_prediction(predict(game, service.store.games(True)))
    return game


@pytest.mark.parametrize(
    "probability", [0, 1, -0.01, 1.01, float("nan"), float("inf"), -float("inf"), True, 5e-324]
)
def test_fair_odds_has_no_invalid_or_infinite_output(probability):
    assert fair_decimal_odds(probability) is None


def test_fair_odds_full_precision_and_identity():
    p = 0.3141592653589793
    odds = fair_decimal_odds(p)
    assert odds == 1 / p
    assert p * odds - 1 == pytest.approx(0)
    assert fair_decimal_odds(0.5) == 2


def test_risk_explains_evidence_without_claiming_confidence(service, risk_game):
    run = service.prediction(risk_game.id)
    original = run.model_dump(mode="json")
    report = analyze_risk(service, risk_game.id, "home")
    assert report.available and report.prediction_id == run.id
    assert report.failure_probability == pytest.approx(1 - report.probability)
    assert report.fair_odds == fair_decimal_odds(report.probability)
    assert report.evidence.league_games == len(run.snapshot)
    assert report.evidence.home_at_home >= 8 and report.evidence.away_at_away >= 8
    assert report.validation.status == "experimental" and report.demo
    assert report.observed_for and report.observed_against
    assert "confidence" not in report.model_dump() and "risk_score" not in report.model_dump()
    assert service.prediction(risk_game.id).model_dump(mode="json") == original
    assert "prórroga" in report.rules and "margen cero" in report.odds_basis


def test_abstention_unknown_market_missing_publication_and_stale_event(service, risk_game):
    report = analyze_risk(service, risk_game.id, "asian_home_0")
    assert not report.available and report.failure_probability is None and report.fair_odds is None
    game = risk_game.model_copy(update={"id": uuid4()})
    service.store.save_game(game)
    assert analyze_risk(service, game.id, "home").prediction_id is None
    changed = risk_game.model_copy(update={"starts_at": risk_game.starts_at + timedelta(days=1)})
    service.store.save_game(changed)
    report = analyze_risk(service, changed.id, "home")
    assert not report.available and "cambió" in report.reason


def test_not_evaluable_after_kickoff_or_without_snapshot(service, risk_game):
    assert not analyze_risk(service, risk_game.id, "home", as_of=risk_game.starts_at).available
    prediction = service.prediction(risk_game.id).model_copy(
        update={"id": uuid4(), "snapshot": [], "created_at": datetime.now(UTC)}
    )
    service.store.save_prediction(prediction)
    report = analyze_risk(service, risk_game.id, "home")
    assert not report.available and report.probability is None


def test_comparison_preserves_order_and_never_produces_joint_odds(service, risk_game):
    items = [analyze_risk(service, risk_game.id, code) for code in ("home", "away")]
    report = compare_risks(items)
    assert [r.market for r in report.items] == ["home", "away"]
    assert report.joint_probability is None and report.joint_fair_odds is None
    assert report.comparable and any("Incompatibles" in w for w in report.warnings)
    different = risk_game.model_copy(update={"id": uuid4()})
    service.store.save_game(different)
    assert not compare_risks([items[0], analyze_risk(service, different.id, "home")]).comparable
    with pytest.raises(ValueError):
        RiskInput(selections=[{"game_id": risk_game.id, "market": "home"}] * 2)


def test_saved_risk_is_linked_immutable_and_mode_isolated(service, risk_game):
    report = analyze_risk(service, risk_game.id, "over25")
    with service.store.sessions() as db:
        before = db.scalar(
            select(PredictionRun.payload).where(PredictionRun.id == str(report.prediction_id))
        )
    save_reports(service.store.sessions, [report])
    assert get_report(service.store.sessions, report.id, True) == report
    with pytest.raises(Exception, match="no encontrado"):
        get_report(service.store.sessions, report.id, False)
    with pytest.raises(DatabaseError), service.store.sessions.begin() as db:
        db.execute(
            update(RiskAssessment).where(RiskAssessment.id == str(report.id)).values(payload={})
        )
    with service.store.sessions() as db:
        assert (
            db.scalar(
                select(PredictionRun.payload).where(PredictionRun.id == str(report.prediction_id))
            )
            == before
        )


def test_risk_http_contract_and_ai_tool_are_consistent(client, service, risk_game):
    selection = {"game_id": str(risk_game.id), "market": "btts_yes"}
    payload = {"selections": [selection]}
    response = client.post("/api/v1/risk/analyze", json=payload)
    assert response.status_code == 200
    report = response.json()["items"][0]
    assert client.get(f"/api/v1/risk/{report['id']}").json() == report
    preview = client.get(f"/api/v1/games/{risk_game.id}/risk?market=btts_yes").json()
    tool = execute("analyze_selection_risk", payload, service)["items"][0]
    assert preview["probability"] == tool["probability"] == report["probability"]
    assert preview["fair_odds"] == tool["fair_odds"]
    assert (
        client.post("/api/v1/risk/analyze", json={"selections": [selection] * 2}).status_code == 422
    )


def test_live_without_credentials_never_initializes_demo(tmp_path):
    from fastapi.testclient import TestClient

    settings = Settings(
        app_env="test",
        database_url=f"sqlite:///{tmp_path}/live.db",
        data_provider_mode="live",
        api_football_key="",
    )
    with TestClient(create_app(settings)) as client:
        health = client.get("/api/v1/health").json()
        assert health["demo"] is False and health["providers"]["football"] == "not_configured"
        assert client.get("/api/v1/games").json()["items"] == []
        assert client.get("/api/v1/predictions/history").json()["evaluation"]["observations"] == 0


async def test_real_observation_cutoff_excludes_later_revisions(service, upcoming):
    # Explicit synthetic test fixtures; never exposed as live data in the application.
    game = upcoming.model_copy(deep=True)
    game.source.demo = False
    history = [g.model_copy(deep=True) for g in service.store.games(True)]
    cutoff = datetime.now(UTC)
    for g in history:
        g.source.demo = False
        g.source.updated_at = cutoff - timedelta(seconds=1)
    baseline = predict(game, history, cutoff=cutoff)
    assert baseline.available
    for g in history:
        g.source.updated_at = cutoff + timedelta(seconds=1)
    assert not predict(game, history, cutoff=cutoff).available


def test_sql_queries_paginate_local_day_and_search_literal(service, risk_game):
    day = risk_game.starts_at.astimezone(service.zone).date()
    page = service.games(day=day, page_size=2)
    assert len(page.items) == 2 and page.total >= 2
    assert not set(g.id for g in page.items) & set(
        g.id for g in service.games(day=day, page=2, page_size=2).items
    )
    assert service.games(search="%_").total == 0
    assert service.games(search=risk_game.home.name.lower()).total > 0


def test_additive_sqlite_schema_keeps_legacy_snapshots(tmp_path):
    # Opening an old database must add risk storage without changing existing payloads.
    import sqlite3

    path = tmp_path / "legacy.db"
    engine, sessions = make_database(f"sqlite:///{path}")
    Store(sessions).cache_set("legacy-marker", {"preserved": True}, 10000)
    engine.dispose()
    with sqlite3.connect(path) as db:
        db.execute("DROP TABLE risk_assessments")
    engine, sessions = make_database(f"sqlite:///{path}")
    assert Store(sessions).cache_get("legacy-marker") == {"preserved": True}
    with sessions() as db:
        assert db.scalar(select(RiskAssessment.id)) is None
    engine.dispose()


def test_analysis_does_not_link_placeholder_during_concurrent_publication(
    service, upcoming, monkeypatch
):
    game = upcoming.model_copy(update={"id": uuid4()})
    service.store.save_game(game)
    prediction = predict(game, service.store.games(True))
    original_read = service.store.latest_prediction
    first = True

    def publish_after_read(game_id, demo):
        nonlocal first
        result = original_read(game_id, demo)
        if first:
            first = False
            service.store.save_prediction(prediction)
        return result

    monkeypatch.setattr(service.store, "latest_prediction", publish_after_read)
    report = analyze_risk(service, game.id, "home")
    assert not report.available and report.prediction_id is None
    save_reports(service.store.sessions, [report])
    assert get_report(service.store.sessions, report.id, True).prediction_id is None
    assert original_read(game.id, True).id == prediction.id
