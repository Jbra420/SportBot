from datetime import UTC, date, datetime, timedelta
from uuid import UUID, uuid4
from zoneinfo import ZoneInfo

from app.predictions.evaluation import metrics
from app.predictions.football.poisson import predict
from app.providers.demo import DemoProvider
from app.schemas.domain import Game, Page, Prediction, Status


class SportsService:
    def __init__(self, store, settings):
        self.store, self.settings = store, settings
        self.zone = ZoneInfo(settings.app_timezone)

    async def initialize_demo(self):
        if not self.settings.demo:
            return
        today = datetime.now(self.zone).date()
        provider = DemoProvider(self.settings.app_timezone)
        # Once per day. Stored demo history survives server restarts.
        seed_key = f"demo-seed:v1:{today}"
        if self.store.cache_get(seed_key):
            return
        for days in range(-84, 4):
            for game in await provider.games_by_date(today + timedelta(days=days)):
                self.store.save_game(game)
        games = self.store.games(True)
        for game in games:
            if game.status == Status.scheduled:
                self.store.save_prediction(predict(game, games))
        self.store.cache_set(seed_key, {"complete": True}, 172800)

    def game(self, identity: UUID | str) -> Game:
        return self.store.game(identity, self.settings.demo)

    def games(
        self,
        day: date | None = None,
        competition: UUID | None = None,
        country: str | None = None,
        search: str | None = None,
        status: str | None = None,
        sport: str = "football",
        page: int = 1,
        page_size: int = 50,
        *,
        season: int | None = None,
        team: UUID | None = None,
        after: datetime | None = None,
        before: datetime | None = None,
        descending: bool = False,
    ) -> Page[Game]:
        games, total, updated_at = self.store.query_games(
            self.settings.demo,
            self.zone,
            day=day,
            competition=competition,
            country=country,
            search=search,
            status=status,
            sport=sport,
            page=page,
            page_size=page_size,
            season=season,
            team=team,
            after=after,
            before=before,
            descending=descending,
        )
        return Page(
            items=games,
            total=total,
            page=page,
            page_size=page_size,
            demo=self.settings.demo,
            updated_at=updated_at,
        )

    def competitions(self):
        return self.store.competitions(self.settings.demo)

    def prediction(self, identity: UUID | str) -> Prediction:
        game = self.game(identity)
        previous = self.store.latest_prediction(game.id, self.settings.demo)
        if previous:
            return previous
        # Read-only: public HTTP/tool reads never publish a new forecast.
        return Prediction(
            id=uuid4(),
            game_id=game.id,
            created_at=datetime.now(UTC),
            available=False,
            reason="Sin pronóstico publicado. Ejecuta el trabajo predictions antes del inicio.",
            sources=[game.source],
            demo=game.source.demo,
        )

    def form(self, identity: UUID | str, limit: int = 5) -> dict:
        game = self.game(identity)
        cutoff = min(game.starts_at, datetime.now(UTC))
        history = [
            g
            for g in self.store.games(self.settings.demo)
            if g.id != game.id
            and g.status == Status.finished
            and g.competition.id == game.competition.id
            and g.competition.season == game.competition.season
            and g.starts_at < cutoff
            and g.finished_at is not None
            and g.finished_at < cutoff
            and (g.source.demo or g.source.updated_at < cutoff)
            and g.regulation_home is not None
            and g.regulation_away is not None
        ]
        history.sort(key=lambda g: g.starts_at, reverse=True)

        def for_team(team):
            recent = [g for g in history if team.id in (g.home.id, g.away.id)][:limit]

            def summary(venue):
                rows = [
                    g for g in history if (g.home.id if venue == "home" else g.away.id) == team.id
                ]
                scored = sum(
                    (g.regulation_home if venue == "home" else g.regulation_away) for g in rows
                )
                conceded = sum(
                    (g.regulation_away if venue == "home" else g.regulation_home) for g in rows
                )
                return {
                    "games": len(rows),
                    "goals_for": scored,
                    "goals_against": conceded,
                    "goals_per_game": scored / len(rows) if rows else None,
                }

            return {
                "team_id": str(team.id),
                "recent": [g.model_dump(mode="json") for g in recent],
                "home": summary("home"),
                "away": summary("away"),
            }

        h2h = [
            g.model_dump(mode="json")
            for g in history
            if {g.home.id, g.away.id} == {game.home.id, game.away.id}
        ][:limit]
        return {
            "home": for_team(game.home),
            "away": for_team(game.away),
            "head_to_head": h2h,
            "source": game.source.model_dump(mode="json"),
        }

    def history(
        self,
        competition: UUID | None = None,
        market: str | None = None,
        day: date | None = None,
        page: int = 1,
        page_size: int = 50,
    ):
        rows, probs, outcomes, seen = [], [], [], set()
        for prediction in self.store.history(self.settings.demo):
            game = self.game(prediction.game_id)
            if competition and game.competition.id != competition:
                continue
            if day and prediction.created_at.astimezone(self.zone).date() != day:
                continue
            if market and not any(m.code == market for m in prediction.markets):
                continue
            result = self.store.result(prediction.id)
            rows.append(
                {
                    "prediction": prediction.model_dump(mode="json"),
                    "game": game.model_dump(mode="json"),
                    "result": result,
                    "state": "evaluated"
                    if result
                    else "pending"
                    if prediction.available
                    else "abstained",
                }
            )
            # Latest eligible version per game avoids weighting reruns as extra observations.
            if result and game.id not in seen and prediction.available:
                seen.add(game.id)
                p = {m.code: m.probability for m in prediction.markets}
                probs.append([p[k] for k in ("home", "draw", "away")])
                outcomes.append(result["outcome"])
        return {
            "items": rows[(page - 1) * page_size : page * page_size],
            "total": len(rows),
            "page": page,
            "page_size": page_size,
            "demo": self.settings.demo,
            "evaluation": metrics(probs, outcomes),
        }
