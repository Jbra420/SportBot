"""Descriptive football performance from stored observations, independent of forecasts."""

from datetime import UTC, datetime

from app.core.errors import DomainError
from app.schemas.analysis import (
    CompetitionAnalysis,
    CoverageObservation,
    DatasetCounts,
    FormResult,
    Performance,
    TeamPerformance,
)
from app.schemas.domain import Status


def summarize_performance(team, games, window: int) -> Performance:
    results = []
    for game in sorted(games, key=lambda g: (g.starts_at, str(g.id)), reverse=True):
        home = game.home.id == team.id
        gf = game.regulation_home if home else game.regulation_away
        ga = game.regulation_away if home else game.regulation_home
        results.append(
            FormResult(
                game_id=game.id,
                starts_at=game.starts_at,
                time_precision=game.time_precision,
                opponent=game.away.name if home else game.home.name,
                venue="home" if home else "away",
                result="win" if gf > ga else "draw" if gf == ga else "loss",
                goals_for=gf,
                goals_against=ga,
            )
        )
    count = len(results)
    gf, ga = sum(r.goals_for for r in results), sum(r.goals_against for r in results)
    return Performance(
        played=count,
        wins=sum(r.result == "win" for r in results),
        draws=sum(r.result == "draw" for r in results),
        losses=sum(r.result == "loss" for r in results),
        goals_for=gf,
        goals_against=ga,
        goals_for_per_game=gf / count if count else None,
        goals_against_per_game=ga / count if count else None,
        clean_sheets=sum(r.goals_against == 0 for r in results),
        scored_games=sum(r.goals_for > 0 for r in results),
        form=results[:window],
    )


def eligible_results(games, cutoff):
    """Only verified regulation results available by the requested observation cutoff."""
    return [
        g
        for g in games
        if g.status == Status.finished
        and g.starts_at < cutoff
        and g.source.updated_at <= cutoff
        and g.finished_at is not None
        and g.finished_at <= cutoff
        and g.regulation_home is not None
        and g.regulation_away is not None
    ]


def analyze_competition(service, identity, season=None, window=5, *, context_game=None):
    catalog = service.store.competition(identity, service.settings.demo)
    if catalog.sport != "football":
        raise DomainError("Análisis de rendimiento disponible únicamente para fútbol", 422)
    seasons = service.store.competition_seasons(identity, service.settings.demo)
    season = catalog.season if season is None else season
    if season not in seasons:
        raise DomainError("Temporada sin datos almacenados para esta competición", 404, "not_found")
    games = service.store.competition_games(identity, season, service.settings.demo)
    # Metadata comes from this season's snapshot, never another season's coverage.
    competition = (
        max(games, key=lambda g: (g.source.updated_at, str(g.id))).competition if games else catalog
    )
    now = datetime.now(UTC)
    cutoff = min(now, context_game.starts_at) if context_game else now
    candidates = [g for g in games if not context_game or g.id != context_game.id]
    observed = [g for g in candidates if g.source.updated_at <= cutoff]
    finished = [g for g in observed if g.status == Status.finished]
    eligible = eligible_results(finished, cutoff)
    known = {}
    for game in sorted(observed, key=lambda g: (g.source.updated_at, str(g.id))):
        for team in (game.home, game.away):
            known[team.id] = team
    if context_game:
        known = {t.id: t for t in (context_game.home, context_game.away)}
    teams = []
    for team in sorted(known.values(), key=lambda t: (t.name.casefold(), str(t.id))):
        pertinent = [g for g in eligible if team.id in (g.home.id, g.away.id)]
        teams.append(
            TeamPerformance(
                team=team,
                overall=summarize_performance(team, pertinent, window),
                home=summarize_performance(
                    team, [g for g in pertinent if g.home.id == team.id], window
                ),
                away=summarize_performance(
                    team, [g for g in pertinent if g.away.id == team.id], window
                ),
            )
        )
    counts = DatasetCounts(
        games=len(candidates),
        teams=len(teams),
        finished=len(finished),
        scheduled_future=sum(
            g.status == Status.scheduled and g.starts_at > cutoff for g in observed
        ),
        scheduled_past=sum(
            g.status == Status.scheduled and g.starts_at <= cutoff for g in observed
        ),
        live=sum(g.status == Status.live for g in observed),
        postponed=sum(g.status == Status.postponed for g in observed),
        cancelled=sum(g.status == Status.cancelled for g in observed),
        usable_results=len(eligible),
        missing_regulation=sum(
            g.regulation_home is None or g.regulation_away is None for g in finished
        ),
        unavailable_observations=len(candidates) - len(observed),
    )
    details = service.store.competition_details(identity, season, service.settings.demo)
    details = [(kind, block) for kind, block in details if block.source.updated_at <= cutoff]
    optional = competition.coverage.get("fixtures", {})
    optional = optional if isinstance(optional, dict) else {}
    coverage = []
    for kind, label, support in [
        ("statistics", "Estadísticas de partido", optional.get("statistics_fixtures")),
        ("injuries", "Lesiones y suspensiones", competition.coverage.get("injuries")),
        ("lineups", "Alineaciones", optional.get("lineups")),
    ]:
        blocks = [block for k, block in details if k == kind]
        coverage.append(
            CoverageObservation(
                kind=kind,
                label=label,
                provider_support=support if isinstance(support, bool) else None,
                synced_games=len(blocks),
                games_with_records=sum(b.available and bool(b.items) for b in blocks),
            )
        )
    sources = {}
    for game in sorted(observed, key=lambda g: (g.source.updated_at, str(g.id))):
        sources[(game.source.name, game.source.url)] = game.source
    status = (
        "demo"
        if service.settings.demo
        else "historical"
        if eligible and not counts.scheduled_future and not counts.live
        else "stored_data"
        if observed
        else "no_data"
        if context_game or service.settings.api_football_key.get_secret_value()
        else "configuration_pending"
    )
    message = {
        "demo": "Demostración ficticia; sus estadísticas no describen una competición real.",
        "historical": "Historial almacenado. No hay encuentros próximos observados en esta temporada.",
        "stored_data": "Análisis de datos almacenados; no verifica la conexión actual ni la integridad del calendario completo.",
        "configuration_pending": "Configura API_FOOTBALL_KEY localmente para sincronizar datos reales.",
        "no_data": "No hay observaciones disponibles para este alcance y corte temporal.",
    }[status]
    limitations = [
        "Estadísticas descriptivas de resultados de 90 minutos observados; no son predicciones ni clasificación oficial.",
        "La tabla incluye equipos con encuentros sincronizados. El calendario puede estar incompleto; no se calcula un porcentaje de cobertura sin un total oficial.",
        "Los promedios usan todos los resultados elegibles de la temporada; la ventana solo limita la forma reciente.",
        "Cobertura declarada por el proveedor y registros disponibles son dimensiones distintas; cero registros no demuestra ausencia de lesiones.",
        "Las referencias de proveedor son representativas; cada encuentro conserva su fuente y fecha de observación individual.",
    ]
    if context_game:
        limitations.append(
            "Contexto previo al partido: excluye el objetivo y datos observados después del corte. Una importación retrospectiva puede carecer de contexto histórico verificable."
        )
    if counts.scheduled_past:
        limitations.append(
            f"{counts.scheduled_past} encuentros continúan programados con fecha pasada; requieren actualización."
        )
    if counts.unavailable_observations:
        limitations.append(
            f"{counts.unavailable_observations} registros observados después del corte quedan excluidos de las estadísticas."
        )
    return CompetitionAnalysis(
        competition=competition,
        season=season,
        available_seasons=seasons,
        generated_at=now,
        as_of=cutoff,
        context_game_id=context_game.id if context_game else None,
        window=window,
        status=status,
        message=message,
        counts=counts,
        first_event_at=min((g.starts_at for g in observed), default=None),
        last_event_at=max((g.starts_at for g in observed), default=None),
        latest_observed_at=max((g.source.updated_at for g in observed), default=None),
        goals_per_game=sum(g.regulation_home + g.regulation_away for g in eligible) / len(eligible)
        if eligible
        else None,
        teams=teams,
        coverage=coverage,
        sources=list(sources.values()),
        limitations=limitations,
        demo=service.settings.demo,
    )
