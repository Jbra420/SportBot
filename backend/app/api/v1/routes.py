import secrets
from datetime import UTC, datetime
from datetime import date as Date
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Header, Query, Request
from pydantic import BaseModel

from app.ai.chat import respond
from app.ai.gemini import GeminiGateway
from app.core.errors import DomainError
from app.jobs.runner import run_job
from app.providers.football_data import PROVIDER as FOOTBALL_DATA
from app.providers.football_data import FootballData
from app.repositories.risk import get_report, save_reports
from app.schemas.analysis import CompetitionAnalysis
from app.schemas.chat import ChatInput, ChatOutput
from app.schemas.domain import (
    AccumulatorInput,
    AccumulatorResult,
    Competition,
    DetailBlock,
    Game,
    Page,
    Prediction,
    Status,
)
from app.schemas.explorer import ExplorerFilters, ExplorerReport
from app.schemas.matchup import MatchupInput, MatchupReport, MatchupTeams
from app.schemas.reading import MatchupReading
from app.schemas.refresh import AIStatus, ProviderStatus, RefreshReport
from app.schemas.risk import RiskComparison, RiskInput, RiskReport
from app.services.accumulators import analyze_accumulator
from app.services.analysis import analyze_competition
from app.services.explorer import explore_competition
from app.services.matchup import analyze_matchup, matchup_teams
from app.services.reading import read_matchup
from app.services.refresh import refresh_matchup
from app.services.risk import analyze_risk, compare_risks

router = APIRouter(prefix="/api/v1")


def service(request: Request):
    return request.app.state.service


@router.get("/health")
def health(request: Request, svc=Depends(service)) -> dict:
    _, stored_games, _ = svc.store.query_games(svc.settings.demo, svc.zone, page_size=1)
    return {
        "status": "ok",
        "version": "0.1.0",
        "demo": svc.settings.demo,
        "timezone": svc.settings.app_timezone,
        "server_time": datetime.now(svc.zone).isoformat(),
        "storage": "sqlite-local"
        if svc.settings.database_url.startswith("sqlite")
        else "postgresql",
        "providers": {
            "football": "demo"
            if svc.settings.demo
            else "disabled"
            if svc.settings.api_football_key.get_secret_value()
            and not svc.settings.external_services_enabled
            else "configured_unverified"
            if svc.settings.api_football_key.get_secret_value()
            else "not_configured",
            "openai": "configured"
            if svc.settings.openai_api_key.get_secret_value()
            and svc.settings.openai_model
            and svc.settings.external_services_enabled
            and svc.settings.assistant_mode == "openai"
            else "disabled"
            if svc.settings.openai_api_key.get_secret_value() and svc.settings.openai_model
            else "not_configured",
            "nba": "coming_soon",
        },
        "local_only": True,
        "external_services_enabled": svc.settings.external_services_enabled,
        "assistant": {
            "mode": svc.settings.assistant_mode,
            "available": svc.settings.assistant_mode in ("local", "gemini")
            or (
                svc.settings.assistant_mode == "openai"
                and svc.settings.external_services_enabled
                and bool(svc.settings.openai_api_key.get_secret_value())
                and bool(svc.settings.openai_model)
            ),
        },
        "data": {
            "stored_games": stored_games,
            "mode": svc.settings.data_provider_mode,
            "league": svc.settings.football_league_id,
            "season": svc.settings.football_season,
            "message": "Datos ficticios de demostración."
            if svc.settings.demo
            else "Perfil local sin servicios externos. Historial real almacenado disponible."
            if stored_games and not svc.settings.external_services_enabled
            else "Perfil local sin servicios externos. Importa el historial gratuito incluido para empezar."
            if not svc.settings.external_services_enabled
            else "Datos reales almacenados disponibles. La conexión actual a API-Football sigue sin verificar."
            if stored_games
            else "Acceso externo sin verificar. Sincroniza la liga configurada."
            if svc.settings.api_football_key.get_secret_value()
            else "Configuración pendiente: API_FOOTBALL_KEY en backend/.env. No se cargan datos demo.",
        },
    }


@router.get("/sports")
def sports() -> list[dict]:
    return [
        {"id": "football", "name": "Fútbol", "available": True},
        {"id": "basketball", "name": "NBA", "available": False},
    ]


@router.get("/countries")
def countries(svc=Depends(service)) -> list[dict]:
    return [{"name": c} for c in sorted({c.country for c in svc.competitions()})]


@router.get("/competitions", response_model=Page[Competition])
def competitions(
    country: str | None = Query(None, max_length=100),
    search: str | None = Query(None, max_length=100),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    svc=Depends(service),
):
    rows, total = svc.store.query_competitions(
        svc.settings.demo, country=country, search=search, page=page, page_size=page_size
    )
    return Page(
        items=rows,
        total=total,
        page=page,
        page_size=page_size,
        demo=svc.settings.demo,
    )


@router.get("/competitions/{id}/analysis", response_model=CompetitionAnalysis)
def competition_analysis(
    id: UUID,
    season: int | None = Query(None, ge=2000, le=2100),
    window: int = Query(5, ge=1, le=20),
    svc=Depends(service),
):
    return analyze_competition(svc, id, season, window)


@router.get("/matchups/teams", response_model=MatchupTeams)
def matchup_catalog(svc=Depends(service)):
    return matchup_teams(svc)


@router.post("/matchups/analyze", response_model=MatchupReport)
def matchup_analysis(data: MatchupInput, svc=Depends(service)):
    return analyze_matchup(svc, data)


@router.post("/matchups/refresh", response_model=RefreshReport)
async def matchup_refresh(data: MatchupInput, svc=Depends(service)):
    return await refresh_matchup(svc, data)


@router.post("/matchups/reading", response_model=MatchupReading)
async def matchup_reading(data: MatchupInput, svc=Depends(service)):
    return await read_matchup(svc, data)


@router.get("/providers/football-data", response_model=ProviderStatus)
def football_data_status(svc=Depends(service)):
    settings = svc.settings
    reason = FootballData.availability(settings)
    return ProviderStatus(
        available=reason is None,
        message=reason or "football-data.org activo: actualización bajo demanda con caché",
        linked_teams=svc.store.linked_count(FOOTBALL_DATA, "team"),
        daily_budget=settings.football_data_daily_budget,
        used_today=svc.store.budget_used(f"{FOOTBALL_DATA}:{datetime.now(UTC).date()}"),
        cache_hours=settings.football_data_cache_hours,
    )


@router.get("/ai/status", response_model=AIStatus)
async def ai_status(svc=Depends(service)):
    settings = svc.settings
    reason = GeminiGateway.availability(settings)
    gateway = GeminiGateway(settings, svc.store)
    try:
        usage = gateway.usage()
    finally:
        await gateway.close()
    exhausted = (
        usage["remote_exhausted"] or usage["requests_used"] >= settings.gemini_daily_requests
    )
    return AIStatus(
        available=reason is None and not exhausted,
        message=reason
        or (
            "Cupo diario agotado; se reanuda a medianoche (Pacífico)"
            if exhausted
            else "Gemini activo"
        ),
        model=settings.gemini_model,
        day=usage["day"],
        requests_used=usage["requests_used"],
        requests_limit=settings.gemini_daily_requests,
        requests_per_minute=settings.gemini_requests_per_minute,
        tokens_used=usage["tokens_used"],
        tokens_limit=settings.gemini_daily_tokens,
        remote_exhausted=usage["remote_exhausted"],
        resets_at=usage["resets_at"],
    )


@router.get("/competitions/{id}/explorer", response_model=ExplorerReport)
def competition_explorer(id: UUID, filters: ExplorerFilters = Query(), svc=Depends(service)):
    return explore_competition(svc, id, filters)


@router.get("/competitions/{id}/games", response_model=Page[Game])
def competition_games(
    id: UUID,
    season: int | None = Query(None, ge=2000, le=2100),
    period: Literal["upcoming", "finished", "all"] = "upcoming",
    team: UUID | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    svc=Depends(service),
):
    catalog = svc.store.competition(id, svc.settings.demo)
    season = catalog.season if season is None else season
    if season not in svc.store.competition_seasons(id, svc.settings.demo):
        raise DomainError("Temporada sin datos almacenados para esta competición", 404)
    now = datetime.now(UTC)
    return svc.games(
        competition=id,
        season=season,
        team=team,
        page=page,
        page_size=page_size,
        status="scheduled"
        if period == "upcoming"
        else "finished"
        if period == "finished"
        else None,
        after=now if period == "upcoming" else None,
        before=now if period == "finished" else None,
        descending=period == "finished",
    )


@router.get("/games", response_model=Page[Game])
def games(
    date: Date | None = None,
    competition: UUID | None = None,
    country: str | None = Query(None, max_length=100),
    search: str | None = Query(None, max_length=100),
    status: Status | None = None,
    sport: Literal["football", "basketball"] = "football",
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    svc=Depends(service),
):
    return svc.games(
        date or datetime.now(svc.zone).date(),
        competition,
        country,
        search,
        status,
        sport,
        page,
        page_size,
    )


@router.get("/games/{id}", response_model=Game)
def game(id: UUID, svc=Depends(service)):
    return svc.game(id)


@router.get("/games/{id}/analysis", response_model=CompetitionAnalysis)
def game_analysis(id: UUID, window: int = Query(5, ge=1, le=20), svc=Depends(service)):
    game = svc.game(id)
    return analyze_competition(
        svc, game.competition.id, game.competition.season, window, context_game=game
    )


@router.get("/games/{id}/statistics", response_model=DetailBlock)
def statistics(id: UUID, svc=Depends(service)):
    return svc.store.detail(svc.game(id), "statistics")


@router.get("/games/{id}/form")
def form(id: UUID, limit: int = Query(5, ge=1, le=20), svc=Depends(service)) -> dict:
    return svc.form(id, limit)


@router.get("/games/{id}/injuries", response_model=DetailBlock)
def injuries(id: UUID, svc=Depends(service)):
    return svc.store.detail(svc.game(id), "injuries")


@router.get("/games/{id}/lineups", response_model=DetailBlock)
def lineups(id: UUID, svc=Depends(service)):
    return svc.store.detail(svc.game(id), "lineups")


@router.get(
    "/games/{id}/predictions", response_model=Prediction, response_model_exclude={"snapshot"}
)
def predictions(id: UUID, svc=Depends(service)):
    return svc.prediction(id)


@router.get("/games/{id}/risk", response_model=RiskReport)
def game_risk(
    id: UUID, market: str = Query("home", min_length=1, max_length=50), svc=Depends(service)
):
    return analyze_risk(svc, id, market)


@router.post("/risk/analyze", response_model=RiskComparison)
def risk_comparison(data: RiskInput, svc=Depends(service)):
    items = [analyze_risk(svc, s.game_id, s.market) for s in data.selections]
    save_reports(svc.store.sessions, items)
    return compare_risks(items)


@router.get("/risk/{id}", response_model=RiskReport)
def saved_risk(id: UUID, svc=Depends(service)):
    return get_report(svc.store.sessions, id, svc.settings.demo)


@router.get("/predictions/history")
def history(
    competition: UUID | None = None,
    market: str | None = Query(None, max_length=50),
    date: Date | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    svc=Depends(service),
) -> dict:
    result = svc.history(competition, market, date, page, page_size)
    for row in result["items"]:
        row["prediction"].pop("snapshot", None)
    return result


@router.post("/accumulators/analyze", response_model=AccumulatorResult)
def accumulator(data: AccumulatorInput, svc=Depends(service)):
    return analyze_accumulator(data, svc)


@router.post("/chat", response_model=ChatOutput)
async def chat(data: ChatInput, svc=Depends(service)):
    return await respond(data, svc)


@router.get("/sync/status")
def sync_status(svc=Depends(service)) -> dict:
    return {"items": svc.store.sync_status(), "demo": svc.settings.demo}


def require_admin(request: Request, authorization: str | None = Header(None)):
    token = request.app.state.service.settings.admin_token.get_secret_value()
    supplied = (authorization or "").removeprefix("Bearer ")
    if not token or not secrets.compare_digest(supplied, token):
        raise DomainError("Se requiere un token administrativo válido", 401, "unauthorized")


class SyncInput(BaseModel):
    kind: Literal[
        "league",
        "catalog",
        "fixtures",
        "history",
        "results",
        "statistics",
        "injuries",
        "lineups",
        "predictions",
        "evaluate",
    ]
    date: Date | None = None
    league: int | None = None
    season: int | None = None


@router.post("/admin/sync", dependencies=[Depends(require_admin)])
async def sync(data: SyncInput, request: Request, svc=Depends(service)) -> dict:
    return await run_job(
        data.kind, svc, request.app.state.provider, data.date, data.league, data.season
    )
