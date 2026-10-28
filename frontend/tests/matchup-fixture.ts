import type { MatchupReport } from "@/types/matchup";
import { game } from "./fixtures";

// Explicit synthetic report for UI behavior. Backend/integration tests verify arithmetic.
const performance = {
  played: 1,
  wins: 0,
  draws: 1,
  losses: 0,
  goals_for: 0,
  goals_against: 0,
  goals_for_per_game: 0,
  goals_against_per_game: 0,
  clean_sheets: 1,
  scored_games: 0,
  form: [
    {
      game_id: game.id,
      starts_at: game.starts_at,
      time_precision: "exact" as const,
      opponent: game.away.name,
      venue: "home" as const,
      result: "draw" as const,
      goals_for: 0,
      goals_against: 0,
    },
  ],
};
export const matchupFixture: MatchupReport = {
  version: "1.0.0",
  as_of: "2026-10-28T12:00:00Z",
  demo: true,
  home: {
    team: game.home,
    recent: {
      requested_size: 5,
      selected_games: 1,
      performance,
      games: [
        {
          ...game,
          status: "finished",
          regulation_home: 0,
          regulation_away: 0,
          finished_at: game.starts_at,
        },
      ],
      excluded: [],
    },
    overall: performance,
    at_venue: performance,
    competitions: [game.competition],
    latest_result: game,
    latest_observed_at: game.source.updated_at,
    upcoming: [],
  },
  away: {
    team: game.away,
    recent: {
      requested_size: 5,
      selected_games: 0,
      performance: {
        ...performance,
        played: 0,
        draws: 0,
        clean_sheets: 0,
        goals_for_per_game: null,
        goals_against_per_game: null,
        form: [],
      },
      games: [],
      excluded: [],
    },
    overall: performance,
    at_venue: performance,
    competitions: [game.competition],
    latest_result: null,
    latest_observed_at: game.source.updated_at,
    upcoming: [],
  },
  head_to_head: {
    requested_size: null,
    selected_games: 0,
    performance: {
      ...performance,
      played: 0,
      draws: 0,
      form: [],
      goals_for_per_game: null,
      goals_against_per_game: null,
    },
    games: [],
    excluded: [],
  },
  scheduled_meetings: [],
  coverage: [
    {
      kind: "injuries",
      label: "Lesiones y suspensiones",
      home_games_with_records: 0,
      away_games_with_records: 0,
      latest_observed_at: null,
    },
  ],
  sources: [game.source],
  limitations: ["Fixture de pruebas; sin capacidad predictiva."],
};
