"""Entirely fictional league and scores. Reproducible across runs for a given day."""

from datetime import UTC, date, datetime, time, timedelta
from uuid import NAMESPACE_URL, uuid5
from zoneinfo import ZoneInfo

import numpy as np

from app.schemas.domain import Competition, Game, Source, Status, Team


def demo_id(key: str):
    return uuid5(NAMESPACE_URL, f"sportbot:demo:{key}")


class DemoProvider:
    sport = "football"

    def __init__(self, timezone_name: str = "America/Guayaquil"):
        self.zone = ZoneInfo(timezone_name)

    async def competitions(self) -> list[Competition]:
        return [
            Competition(
                id=demo_id(f"league:{i}"),
                name=name,
                country=country,
                season=datetime.now(self.zone).year,
                demo=True,
                coverage={
                    "fixtures": {"statistics_fixtures": False, "lineups": False},
                    "injuries": False,
                },
            )
            for i, (name, country) in enumerate(
                [
                    ("Liga del Pacífico · Demo", "Ecuador"),
                    ("Liga del Atlántico · Demo", "España"),
                ]
            )
        ]

    def teams(self, league: int) -> list[Team]:
        names = [
            [
                "Atlético del Puerto",
                "Deportivo Sierra",
                "Unión del Valle",
                "Sporting Costa",
                "Estrella del Sur",
                "Club Aurora",
                "Real Montaña",
                "Academia Central",
            ],
            [
                "Deportivo Bahía",
                "Unión Castilla",
                "Real Horizonte",
                "Atlético Brisa",
                "Sporting Olivo",
                "Club Mirador",
                "Villa del Mar",
                "Estrella Azul",
            ],
        ]
        colors = [
            "#3b82f6",
            "#fbbf24",
            "#22c55e",
            "#f87171",
            "#c084fc",
            "#22d3ee",
            "#fb923c",
            "#94a3b8",
        ]
        return [
            Team(
                id=demo_id(f"team:{league}:{i}"),
                name=name,
                short_name="".join(word[0] for word in name.split())[:3],
                color=colors[i],
            )
            for i, name in enumerate(names[league])
        ]

    async def games_by_date(self, day: date) -> list[Game]:
        games = []
        today = datetime.now(self.zone).date()
        source = Source(
            id=f"demo:{day}",
            name="SportBot · datos ficticios",
            url=None,
            updated_at=datetime.now(UTC).replace(microsecond=0),
            demo=True,
        )
        for league, competition in enumerate(await self.competitions()):
            teams = self.teams(league)
            # Rotating round-robin provides >8 home/away observations per team in history.
            ring = teams[1:]
            shift = day.toordinal() % 7
            ring = ring[shift:] + ring[:shift]
            order = [teams[0]] + ring
            for i in range(4):
                home, away = order[i], order[-1 - i]
                if day.toordinal() % 2:
                    home, away = away, home
                status = Status.finished if day < today else Status.scheduled
                if day == today and i == 0:
                    status = Status.live
                elif day == today and i == 1:
                    status = Status.finished
                start = datetime.combine(day, time(12 + i * 2, league * 30), self.zone)
                rng = np.random.default_rng(day.toordinal() * 100 + league * 10 + i)
                hs, aws = (int(rng.poisson(1.55)), int(rng.poisson(1.15)))
                completed = status == Status.finished
                games.append(
                    Game(
                        id=demo_id(f"game:{day}:{league}:{i}"),
                        competition=competition,
                        home=home,
                        away=away,
                        starts_at=start.astimezone(UTC),
                        status=status,
                        home_score=hs if status != Status.scheduled else None,
                        away_score=aws if status != Status.scheduled else None,
                        regulation_home=hs if completed else None,
                        regulation_away=aws if completed else None,
                        elapsed=62 if status == Status.live else None,
                        venue=f"Estadio {home.name} · Demo",
                        source=source,
                        finished_at=start.astimezone(UTC) + timedelta(hours=2)
                        if completed
                        else None,
                    )
                )
        return games
