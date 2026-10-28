from datetime import date, datetime
from uuid import UUID

from pydantic import Field

from app.core.errors import DomainError
from app.schemas.domain import AccumulatorInput, StrictModel
from app.schemas.risk import RiskInput
from app.services.accumulators import analyze_accumulator
from app.services.analysis import analyze_competition
from app.services.risk import analyze_risk, compare_risks


class Empty(StrictModel):
    pass


class DateArgs(StrictModel):
    date: date


class GameArgs(StrictModel):
    game_id: UUID


class TeamArgs(StrictModel):
    game_id: UUID
    limit: int = Field(default=5, ge=1, le=20)


class CompareArgs(StrictModel):
    game_ids: list[UUID] = Field(min_length=2, max_length=4)


class CompetitionArgs(StrictModel):
    competition_id: UUID
    season: int | None = Field(default=None, ge=2000, le=2100)
    team_ids: list[UUID] = Field(default_factory=list, max_length=2)
    window: int = Field(default=5, ge=1, le=10)


TOOL_MODELS = {
    "get_competition_analysis": (
        CompetitionArgs,
        "Rendimiento observado de una liga/temporada, cobertura y hasta dos equipos para comparar. No es una clasificación oficial ni un pronóstico.",
    ),
    "analyze_selection_risk": (
        RiskInput,
        "Analiza o compara hasta cuatro selecciones: riesgo, incertidumbre, evidencia, cuota justa y abstención. Solo lectura.",
    ),
    "get_today_games": (Empty, "Partidos de hoy, según la zona horaria del sistema."),
    "get_games_by_date": (DateArgs, "Partidos por fecha ISO YYYY-MM-DD."),
    "get_competitions": (Empty, "Competiciones sincronizadas y cobertura."),
    "get_game_details": (GameArgs, "Identidad, equipos, estado, resultado y fuente del partido."),
    "get_team_recent_form": (TeamArgs, "Forma reciente de ambos equipos de un partido."),
    "get_game_statistics": (GameArgs, "Estadísticas observadas; puede no haber cobertura."),
    "get_game_injuries": (GameArgs, "Bajas y suspensiones registradas por el proveedor."),
    "get_game_lineups": (GameArgs, "Alineaciones registradas por el proveedor, sin estimaciones."),
    "get_game_predictions": (GameArgs, "Último pronóstico publicado y versión; puede abstenerse."),
    "compare_games": (CompareArgs, "Comparar hasta cuatro partidos y sus probabilidades."),
    "analyze_accumulator": (
        AccumulatorInput,
        "Comparar cuotas manuales y calcular retornos teóricos.",
    ),
    "get_prediction_history": (Empty, "Historial y evaluación, sin modificar predicciones."),
}


def definitions():
    return [
        {
            "type": "function",
            "name": name,
            "description": description,
            "parameters": model.model_json_schema(),
            "strict": False,
        }
        for name, (model, description) in TOOL_MODELS.items()
    ]


def compact_prediction(prediction):
    return prediction.model_dump(mode="json", exclude={"snapshot"})


def execute(name: str, args: dict, service):
    if name not in TOOL_MODELS:
        raise DomainError("Herramienta no permitida", 403)
    parsed = TOOL_MODELS[name][0].model_validate(args)
    if name == "get_competition_analysis":
        report = analyze_competition(service, parsed.competition_id, parsed.season, parsed.window)
        teams = {row.team.id: row for row in report.teams}
        if any(identity not in teams for identity in parsed.team_ids):
            raise DomainError("Equipo sin observaciones en esta liga y temporada", 404)
        return {
            **report.model_dump(mode="json", exclude={"teams"}),
            "available_teams": [{"id": str(t.team.id), "name": t.team.name} for t in report.teams],
            "teams": [
                teams[identity].model_dump(
                    mode="json", exclude={"home": {"form"}, "away": {"form"}}
                )
                for identity in parsed.team_ids
            ],
        }
    if name == "analyze_selection_risk":
        return compare_risks(
            [analyze_risk(service, s.game_id, s.market) for s in parsed.selections]
        ).model_dump(mode="json")
    if name in {"get_today_games", "get_games_by_date"}:
        day = parsed.date if name == "get_games_by_date" else datetime.now(service.zone).date()
        return service.games(day=day, page_size=20).model_dump(mode="json")
    if name == "get_competitions":
        return {"items": [c.model_dump(mode="json") for c in service.competitions()[:30]]}
    if name == "get_game_details":
        return service.game(parsed.game_id).model_dump(mode="json")
    if name == "get_team_recent_form":
        return service.form(parsed.game_id, parsed.limit)
    if name in {"get_game_statistics", "get_game_injuries", "get_game_lineups"}:
        return service.store.detail(
            service.game(parsed.game_id), name.removeprefix("get_game_")
        ).model_dump(mode="json")
    if name == "get_game_predictions":
        return compact_prediction(service.prediction(parsed.game_id))
    if name == "compare_games":
        return {
            "items": [
                {
                    "game": service.game(g).model_dump(mode="json"),
                    "prediction": compact_prediction(service.prediction(g)),
                }
                for g in parsed.game_ids
            ]
        }
    if name == "analyze_accumulator":
        return analyze_accumulator(parsed, service).model_dump(mode="json")
    result = service.history(page_size=3)
    for row in result["items"]:
        row["prediction"].pop("snapshot", None)
    return result
