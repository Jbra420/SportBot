"""Free, offline descriptive analysis; never turns observed frequency into a forecast."""

from datetime import UTC, datetime
from statistics import mean, median

from app.core.errors import DomainError
from app.schemas.domain import Status
from app.schemas.explorer import (
    ExcludedResult,
    ExplorerFilters,
    ExplorerReport,
    MetricPoint,
    MetricSample,
)
from app.services.analysis import eligible_results, summarize_performance

METRIC_LABELS = {
    "goals_for": "Goles a favor",
    "goals_against": "Goles recibidos",
    "total_goals": "Goles totales del encuentro",
}
SAMPLE_SIZES = {"last5": 5, "last10": 10, "last20": 20, "season": None}


def _sample(team, games, filters, venue, cutoff):
    scoped = [
        g
        for g in games
        if team.id in (g.home.id, g.away.id)
        and (venue == "overall" or (g.home.id == team.id) == (venue == "home"))
    ]
    finished = sorted(
        [
            g
            for g in scoped
            if g.status == Status.finished
            and g.starts_at < cutoff
            and g.source.updated_at <= cutoff
        ],
        key=lambda g: (g.starts_at, str(g.id)),
        reverse=True,
    )
    size = SAMPLE_SIZES[filters.sample]
    # Choose the event window BEFORE removing missing results. Never backfill it.
    selected = finished if size is None else finished[:size]
    usable = eligible_results(selected, cutoff)
    eligible_ids = {g.id for g in usable}
    points = []
    for game in reversed(usable):
        home = game.home.id == team.id
        gf, ga = (
            (game.regulation_home, game.regulation_away)
            if home
            else (game.regulation_away, game.regulation_home)
        )
        value = {"goals_for": gf, "goals_against": ga, "total_goals": gf + ga}[filters.metric]
        points.append(
            MetricPoint(
                game_id=game.id,
                starts_at=game.starts_at,
                time_precision=game.time_precision,
                opponent=game.away if home else game.home,
                venue="home" if home else "away",
                goals_for=gf,
                goals_against=ga,
                value=value,
                above=value > filters.threshold,
                source=game.source,
            )
        )
    values = [p.value for p in points]
    above = sum(p.above for p in points)
    excluded = [
        ExcludedResult(
            game_id=g.id,
            starts_at=g.starts_at,
            time_precision=g.time_precision,
            reason="Marcador de 90 minutos ausente"
            if g.regulation_home is None or g.regulation_away is None
            else "Finalización no verificada antes del corte",
        )
        for g in selected
        if g.id not in eligible_ids
    ]
    return MetricSample(
        team=team,
        venue=venue,
        requested_size=size,
        available_finished=len(finished),
        selected_games=len(selected),
        excluded_games=len(excluded),
        unavailable_observations=sum(g.source.updated_at > cutoff for g in scoped),
        n=len(values),
        mean=mean(values) if values else None,
        median=median(values) if values else None,
        minimum=min(values, default=None),
        maximum=max(values, default=None),
        above_count=above,
        below_count=len(values) - above,
        observed_above_rate=above / len(values) if values else None,
        performance=summarize_performance(team, usable, 0),
        season_performance=summarize_performance(team, eligible_results(finished, cutoff), 0),
        points=points,
        excluded=excluded,
    )


def explore_competition(service, identity, filters: ExplorerFilters) -> ExplorerReport:
    catalog = service.store.competition(identity, service.settings.demo)
    if catalog.sport != "football":
        raise DomainError("Explorador disponible únicamente para fútbol", 422)
    season = filters.season if filters.season is not None else catalog.season
    if season not in service.store.competition_seasons(identity, service.settings.demo):
        raise DomainError("Temporada sin datos almacenados", 404)
    games = service.store.competition_games(identity, season, service.settings.demo)
    cutoff = datetime.now(UTC)
    observed = sorted(
        [g for g in games if g.source.updated_at <= cutoff],
        key=lambda g: (g.source.updated_at, str(g.id)),
    )
    teams = {t.id: t for g in observed for t in (g.home, g.away)}
    if filters.team not in teams or (filters.compare_team and filters.compare_team not in teams):
        raise DomainError("Equipo sin observaciones en esta competición y temporada", 404)
    if filters.compare_team == filters.team:
        raise DomainError("Elige dos equipos distintos para comparar", 422)
    competition = observed[-1].competition if observed else catalog
    filters = filters.model_copy(update={"season": season})
    primary = _sample(teams[filters.team], games, filters, filters.venue, cutoff)
    comparison = (
        _sample(teams[filters.compare_team], games, filters, filters.compare_venue, cutoff)
        if filters.compare_team
        else None
    )
    sources = {}
    for sample in (primary, comparison):
        if sample:
            for point in sample.points:
                previous = sources.get((point.source.name, point.source.url))
                if previous is None or point.source.updated_at > previous.updated_at:
                    sources[(point.source.name, point.source.url)] = point.source
    return ExplorerReport(
        competition=competition,
        season=season,
        filters=filters,
        generated_at=cutoff,
        as_of=cutoff,
        metric_label=METRIC_LABELS[filters.metric],
        threshold_rule=f"Por encima: valor > {filters.threshold:g}; por debajo: valor < {filters.threshold:g}. Goles de 90 minutos; umbral de media unidad, sin empate ni push.",
        primary=primary,
        comparison=comparison,
        sources=list(sources.values()),
        limitations=[
            "Frecuencia observada, no probabilidad futura. No genera cuota justa ni recomendaciones.",
            "El periodo selecciona encuentros finalizados y observados de la localía elegida, antes de excluir marcadores ausentes; no se rellenan con cero ni con partidos más antiguos.",
            "La muestra seleccionada y la temporada se resumen por separado. Los rivales y fechas pueden ser distintos entre equipos.",
            "Datos consultados hoy: no reconstruyen evidencia previa a un partido antiguo. Las observaciones posteriores al corte quedan excluidas.",
            "El historial almacenado puede estar incompleto; no acredita calendario actual, lesiones, alineaciones, tiros ni córners.",
        ],
        demo=service.settings.demo,
    )
