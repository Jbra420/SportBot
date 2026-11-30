"""Partial OpenFootball dataset (Süper Lig 2025/26): only verified results, explicit links."""

import pytest

from app.core.config import Settings
from app.core.errors import DomainError
from app.db.session import make_database
from app.jobs.import_openfootball import dataset_directory, import_dataset, load_dataset
from app.repositories.store import Store
from app.schemas.matchup import MatchupInput
from app.services.matchup import _known_teams, analyze_matchup
from app.services.sports import SportsService


@pytest.fixture
def store(tmp_path):
    settings = Settings(_env_file=None, app_env="test", database_url=f"sqlite:///{tmp_path}/tr.db")
    engine, sessions = make_database(settings.database_url)
    yield Store(sessions), settings
    engine.dispose()


def test_manifest_pins_counts_and_partial_results():
    manifest, data = load_dataset(dataset_directory("tr-2025-26"))
    assert manifest["expected_matches"] == len(data["matches"]) == 306
    assert manifest["expected_results"] == 90 and manifest["partial"] is True
    with pytest.raises(DomainError):
        dataset_directory("../etc")


def test_declared_links_are_required(store):
    s, _ = store
    with pytest.raises(DomainError, match="Vínculo declarado"):
        import_dataset(s, dataset_directory("tr-2025-26"))


def test_import_keeps_only_verified_results_and_reuses_linked_clubs(store):
    s, settings = store
    galatasaray = s.canonical_id("football-data", "team", 610)
    fenerbahce = s.canonical_id("football-data", "team", 613)
    for identity in (galatasaray, fenerbahce):
        s.save_entity(str(identity), "team", {})
    result = import_dataset(s, dataset_directory("tr-2025-26"))
    assert result["processed"] == 90 and result["skipped_without_verified_result"] == 216

    teams = {t.name: t for t in _known_teams(s.team_games(False)).values()}
    assert teams["Galatasaray"].id == galatasaray
    assert teams["Fenerbahçe"].id == fenerbahce
    assert teams["Beşiktaş"].short_name == "BJK"

    games = s.team_games(False)
    assert all(g.regulation_home is not None for g in games)
    report = analyze_matchup(
        SportsService(s, settings),
        MatchupInput(home_team=teams["Beşiktaş"].id, away_team=galatasaray),
    )
    derby = report.head_to_head.games
    assert [
        (g.starts_at.date().isoformat(), g.regulation_home, g.regulation_away) for g in derby
    ] == [("2025-10-04", 1, 1)]
    assert report.home.recent.selected_games == 5

    again = import_dataset(s, dataset_directory("tr-2025-26"))
    assert again["processed"] == 90 and len(s.team_games(False)) == 90
