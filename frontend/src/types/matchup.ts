import { z } from "zod";
import { performanceSchema } from "./analysis";
import {
  competitionSchema,
  gameSchema,
  sourceSchema,
  teamSchema,
} from "./domain";

export const matchupInputSchema = z
  .object({
    home_team: z.string().uuid(),
    away_team: z.string().uuid(),
  })
  .refine((s) => s.home_team !== s.away_team, "Elige dos equipos distintos");
export const matchupTeamsSchema = z.object({
  items: z.array(teamSchema),
  updated_at: z.string().nullable(),
  demo: z.boolean(),
});
const sampleSchema = z.object({
  requested_size: z.number().int().nullable(),
  selected_games: z.number().int().nonnegative(),
  performance: performanceSchema,
  games: z.array(gameSchema),
  excluded: z.array(
    z.object({ game_id: z.string().uuid(), reason: z.string() }),
  ),
});
const matchupTeamSchema = z.object({
  team: teamSchema,
  recent: sampleSchema,
  overall: performanceSchema,
  at_venue: performanceSchema,
  competitions: z.array(competitionSchema),
  latest_result: gameSchema.nullable(),
  latest_observed_at: z.string(),
  upcoming: z.array(gameSchema),
});
export const matchupReportSchema = z.object({
  version: z.literal("1.0.0"),
  as_of: z.string(),
  home: matchupTeamSchema,
  away: matchupTeamSchema,
  head_to_head: sampleSchema,
  scheduled_meetings: z.array(gameSchema),
  coverage: z.array(
    z.object({
      kind: z.enum(["statistics", "injuries", "lineups"]),
      label: z.string(),
      home_games_with_records: z.number().int().nonnegative(),
      away_games_with_records: z.number().int().nonnegative(),
      latest_observed_at: z.string().nullable(),
    }),
  ),
  sources: z.array(sourceSchema),
  limitations: z.array(z.string()),
  demo: z.boolean(),
});
export type MatchupInput = z.infer<typeof matchupInputSchema>;
export type MatchupReport = z.infer<typeof matchupReportSchema>;
export type MatchupSample = z.infer<typeof sampleSchema>;
export type MatchupTeam = z.infer<typeof matchupTeamSchema>;
