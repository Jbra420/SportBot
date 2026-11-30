"""Team-first, read-only analysis of observations available now; no synthetic fixture."""

from datetime import UTC, datetime

from app.core.errors import DomainError
from app.schemas.domain import Status
from app.schemas.matchup import (
    MatchupCoverage,
    MatchupInsight,
    MatchupReport,
    MatchupSample,
    MatchupTeam,
    MatchupTeams,
    MatchupTrend,
    MissingMatchupResult,
)
from app.services.analysis import eligible_results, summarize_performance


def _known_teams(games):
    teams = {}
    for game in sorted(games, key=lambda g: (g.source.updated_at, str(g.id))):
        for team in (game.home, game.away):
            previous = teams.get(team.id)
            # Keep a verified crest even when a later source does not carry one.
            if previous and previous.crest and not team.crest:
                team = team.model_copy(update={"crest": previous.crest})
            teams[team.id] = team
    return teams


def matchup_teams(service):
    cutoff = datetime.now(UTC)
    observed = [
        g for g in service.store.team_games(service.settings.demo) if g.source.updated_at <= cutoff
    ]
    return MatchupTeams(
        items=sorted(_known_teams(observed).values(), key=lambda t: (t.name.casefold(), str(t.id))),
        updated_at=max((g.source.updated_at for g in observed), default=None),
        demo=service.settings.demo,
    )


def _sample(team, games, cutoff, size=None):
    finished = [g for g in games if g.status == Status.finished and g.starts_at < cutoff]
    selected = finished[:size] if size is not None else finished
    usable = eligible_results(selected, cutoff)
    usable_ids = {g.id for g in usable}
    performance = summarize_performance(team, usable, len(usable))
    trends = []
    for key, label, predicate in (
        ("over_1_5", "Más de 1,5 goles totales", lambda r: r.goals_for + r.goals_against > 1.5),
        ("over_2_5", "Más de 2,5 goles totales", lambda r: r.goals_for + r.goals_against > 2.5),
        ("both_score", "Ambos equipos marcaron", lambda r: r.goals_for > 0 and r.goals_against > 0),
        ("clean_sheet", "Portería a cero del equipo", lambda r: r.goals_against == 0),
    ):
        matching = [r.game_id for r in performance.form if predicate(r)]
        trends.append(
            MatchupTrend(
                key=key,
                label=label,
                count=len(matching),
                n=performance.played,
                frequency=len(matching) / performance.played if performance.played else None,
                matching_game_ids=matching,
                other_game_ids=[r.game_id for r in performance.form if r.game_id not in matching],
            )
        )
    return MatchupSample(
        requested_size=size,
        selected_games=len(selected),
        performance=performance,
        trends=trends,
        games=selected,
        excluded=[
            MissingMatchupResult(
                game_id=g.id,
                reason="Marcador de 90 minutos ausente"
                if g.regulation_home is None or g.regulation_away is None
                else "Finalización no verificada antes del corte",
            )
            for g in selected
            if g.id not in usable_ids
        ],
    )


def _summary(home, away, head_to_head):
    insights = []
    for data in (home, away):
        sample, name = data.recent, data.team.name
        p = sample.performance
        text = (
            f"{name}: {p.played} {'resultado válido' if p.played == 1 else 'resultados válidos'} "
            f"de {sample.selected_games} "
            f"{'encuentro reciente seleccionado' if sample.selected_games == 1 else 'encuentros recientes seleccionados'}; "
            f"{p.wins} {'victoria' if p.wins == 1 else 'victorias'}, "
            f"{p.draws} {'empate' if p.draws == 1 else 'empates'} y "
            f"{p.losses} {'derrota' if p.losses == 1 else 'derrotas'}. "
            f"Marcó {p.goals_for} {'gol' if p.goals_for == 1 else 'goles'} "
            f"y recibió {p.goals_against}."
            if p.played
            else f"{name}: sin resultados recientes utilizables; no se puede resumir su forma."
        )
        insights.append(
            MatchupInsight(
                kind="observation" if p.played else "limitation",
                text=text,
                game_ids=[r.game_id for r in p.form],
            )
        )
    n = head_to_head.performance.played
    insights.append(
        MatchupInsight(
            kind="context",
            text=(
                f"Duelos directos con resultado válido en el historial almacenado: {n}. "
                "Se consideran ambas localías; el historial no confirma un próximo encuentro."
                if n
                else "No hay duelos directos con resultado válido en el historial almacenado."
            ),
            game_ids=[r.game_id for r in head_to_head.performance.form],
        )
    )
    insights.append(
        MatchupInsight(
            kind="limitation",
            text="Las muestras pueden tener rivales, periodos y competiciones distintos. "
            "Las frecuencias describen el historial y no estiman probabilidades futuras. "
            "La cobertura de lesiones y alineaciones no acredita el estado actual de las plantillas.",
            game_ids=[],
        )
    )
    return insights


def _team_report(team, games, venue, cutoff):
    pertinent = [g for g in games if team.id in (g.home.id, g.away.id)]
    usable = eligible_results(pertinent, cutoff)
    scopes = {}
    for game in pertinent:
        key = (game.competition.id, game.competition.season)
        previous = scopes.get(key)
        if previous is None or game.source.updated_at > previous.source.updated_at:
            scopes[key] = game
    return MatchupTeam(
        team=team,
        recent=_sample(team, pertinent, cutoff, 5),
        overall=summarize_performance(team, usable, 0),
        at_venue=summarize_performance(
            team,
            [g for g in usable if (g.home.id == team.id) == (venue == "home")],
            0,
        ),
        competitions=sorted(
            [g.competition for g in scopes.values()], key=lambda c: (c.name, -c.season, str(c.id))
        ),
        latest_result=usable[0] if usable else None,
        latest_observed_at=max(g.source.updated_at for g in pertinent),
        upcoming=sorted(
            [g for g in pertinent if g.status == Status.scheduled and g.starts_at > cutoff],
            key=lambda g: (g.starts_at, str(g.id)),
        )[:5],
    )


def analyze_matchup(service, selection):
    cutoff = datetime.now(UTC)
    games = [
        g
        for g in service.store.team_games(
            service.settings.demo, (selection.home_team, selection.away_team)
        )
        if g.source.updated_at <= cutoff
    ]
    teams = _known_teams(games)
    if selection.home_team not in teams or selection.away_team not in teams:
        raise DomainError("Equipo sin datos de fútbol observados en este modo", 404)
    home, away = teams[selection.home_team], teams[selection.away_team]
    meetings = [g for g in games if {g.home.id, g.away.id} == {home.id, away.id}]
    by_id = {str(g.id): g for g in games}
    details = [
        (by_id[identity], kind, block)
        for identity, kind, block in service.store.details_for_games(by_id)
        if block.source.updated_at <= cutoff and block.source.demo == service.settings.demo
    ]
    coverage = []
    for kind, label in (
        ("statistics", "Estadísticas detalladas"),
        ("injuries", "Lesiones y suspensiones"),
        ("lineups", "Alineaciones"),
    ):
        available = [(g, b) for g, k, b in details if k == kind and b.available and b.items]
        coverage.append(
            MatchupCoverage(
                kind=kind,
                label=label,
                home_games_with_records=sum(
                    home.id in (g.home.id, g.away.id) for g, _ in available
                ),
                away_games_with_records=sum(
                    away.id in (g.home.id, g.away.id) for g, _ in available
                ),
                latest_observed_at=max((b.source.updated_at for _, b in available), default=None),
            )
        )
    sources = {}
    for source in sorted(
        [g.source for g in games] + [block.source for _, _, block in details],
        key=lambda s: s.updated_at,
    ):
        sources[(source.name, source.url)] = source
    home_report = _team_report(home, games, "home", cutoff)
    away_report = _team_report(away, games, "away", cutoff)
    head_to_head = _sample(home, meetings, cutoff)
    return MatchupReport(
        as_of=cutoff,
        home=home_report,
        away=away_report,
        head_to_head=head_to_head,
        summary=_summary(home_report, away_report, head_to_head),
        scheduled_meetings=sorted(
            [g for g in meetings if g.status == Status.scheduled and g.starts_at > cutoff],
            key=lambda g: (g.starts_at, str(g.id)),
        ),
        coverage=coverage,
        sources=list(sources.values()),
        limitations=[
            "Comparación solicitada por el usuario; no crea ni confirma un encuentro programado. No publica pronósticos ni calcula probabilidades o cuotas.",
            "Se consulta lo almacenado y observado hasta el corte, sin actualizar proveedores externos. Revisa las fechas: los datos pueden ser históricos o incompletos.",
            "Últimos cinco: encuentros finalizados, de cualquier competición, temporada y localía almacenadas; se excluyen después los resultados de 90 minutos ausentes o no verificados, sin rellenar con partidos anteriores.",
            "Los duelos directos incluyen ambas localías y todas las temporadas almacenadas; su resumen se expresa desde el primer equipo elegido. Las muestras de los equipos pueden tener rivales y periodos diferentes.",
            "Las estadísticas adicionales indican registros históricos, no disponibilidad actual de jugadores. Cero registros no demuestra ausencia de lesiones. Consulta la ficha de cada encuentro para sus detalles.",
            "Las fuentes conservan identidades separadas salvo correspondencia verificada. No se fusionan equipos ni partidos por sus nombres.",
        ],
        demo=service.settings.demo,
    )
