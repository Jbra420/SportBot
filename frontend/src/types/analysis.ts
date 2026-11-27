import { z } from "zod";
import { competitionSchema, sourceSchema, teamSchema } from "./domain";

export const performanceSchema = z.object({
  played: z.number().int().nonnegative(),
  wins: z.number().int().nonnegative(),
  draws: z.number().int().nonnegative(),
  losses: z.number().int().nonnegative(),
  goals_for: z.number().nonnegative(),
  goals_against: z.number().nonnegative(),
  goals_for_per_game: z.number().nonnegative().nullable(),
  goals_against_per_game: z.number().nonnegative().nullable(),
  clean_sheets: z.number().nonnegative(),
  scored_games: z.number().nonnegative(),
  form: z.array(
    z.object({
      game_id: z.string().uuid(),
      starts_at: z.string(),
      time_precision: z.enum(["exact", "date"]),
      opponent: z.string(),
      venue: z.enum(["home", "away"]),
      result: z.enum(["win", "draw", "loss"]),
      goals_for: z.number(),
      goals_against: z.number(),
    }),
  ),
});
export const teamPerformanceSchema = z.object({
  team: teamSchema,
  overall: performanceSchema,
  home: performanceSchema,
  away: performanceSchema,
});
export const competitionAnalysisSchema = z.object({
  competition: competitionSchema,
  season: z.number(),
  available_seasons: z.array(z.number()),
  generated_at: z.string(),
  as_of: z.string(),
  context_game_id: z.string().uuid().nullable(),
  window: z.number(),
  status: z.enum([
    "demo",
    "configuration_pending",
    "no_data",
    "historical",
    "stored_data",
  ]),
  message: z.string(),
  counts: z.object({
    games: z.number(),
    teams: z.number(),
    finished: z.number(),
    scheduled_future: z.number(),
    scheduled_past: z.number(),
    live: z.number(),
    postponed: z.number(),
    cancelled: z.number(),
    usable_results: z.number(),
    missing_regulation: z.number(),
    unavailable_observations: z.number(),
  }),
  first_event_at: z.string().nullable(),
  last_event_at: z.string().nullable(),
  latest_observed_at: z.string().nullable(),
  goals_per_game: z.number().nullable(),
  teams: z.array(teamPerformanceSchema),
  coverage: z.array(
    z.object({
      kind: z.enum(["statistics", "injuries", "lineups"]),
      label: z.string(),
      provider_support: z.boolean().nullable(),
      synced_games: z.number(),
      games_with_records: z.number(),
    }),
  ),
  sources: z.array(sourceSchema),
  limitations: z.array(z.string()),
  demo: z.boolean(),
});
export type CompetitionAnalysis = z.infer<typeof competitionAnalysisSchema>;
export type TeamPerformance = z.infer<typeof teamPerformanceSchema>;
export type Performance = z.infer<typeof performanceSchema>;
export type Venue = "overall" | "home" | "away";
