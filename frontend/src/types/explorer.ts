import { z } from "zod";
import { competitionSchema, sourceSchema, teamSchema } from "./domain";
import { performanceSchema } from "./analysis";

export const metricLabels = {
  goals_for: "Goles a favor",
  goals_against: "Goles recibidos",
  total_goals: "Goles totales del encuentro",
};
export const sampleLabels = {
  last5: "Últimos 5",
  last10: "Últimos 10",
  last20: "Últimos 20",
  season: "Temporada completa",
};
export const venueLabels = {
  overall: "Todas las localías",
  home: "En casa",
  away: "Fuera de casa",
};
export const explorerFiltersSchema = z.object({
  team: z.string().uuid(),
  season: z.number().int().min(2000).max(2100).nullable().optional(),
  metric: z
    .enum(["goals_for", "goals_against", "total_goals"])
    .default("total_goals"),
  sample: z.enum(["last5", "last10", "last20", "season"]).default("last10"),
  venue: z.enum(["overall", "home", "away"]).default("overall"),
  threshold: z
    .number()
    .min(0.5)
    .max(9.5)
    .refine((v) => Number.isInteger(v - 0.5))
    .default(2.5),
  compare_team: z.string().uuid().nullable().default(null),
  compare_venue: z.enum(["overall", "home", "away"]).default("overall"),
});
const pointSchema = z.object({
  game_id: z.string().uuid(),
  starts_at: z.string(),
  time_precision: z.enum(["date", "exact"]),
  opponent: teamSchema,
  venue: z.enum(["home", "away"]),
  goals_for: z.number().int().nonnegative(),
  goals_against: z.number().int().nonnegative(),
  value: z.number().int().nonnegative(),
  above: z.boolean(),
  source: sourceSchema,
});
const metricSampleSchema = z.object({
  team: teamSchema,
  venue: z.enum(["overall", "home", "away"]),
  requested_size: z.number().nullable(),
  available_finished: z.number(),
  selected_games: z.number(),
  excluded_games: z.number(),
  unavailable_observations: z.number(),
  n: z.number(),
  mean: z.number().nullable(),
  median: z.number().nullable(),
  minimum: z.number().nullable(),
  maximum: z.number().nullable(),
  above_count: z.number(),
  below_count: z.number(),
  observed_above_rate: z.number().min(0).max(1).nullable(),
  performance: performanceSchema,
  season_performance: performanceSchema,
  points: z.array(pointSchema),
  excluded: z.array(
    z.object({
      game_id: z.string().uuid(),
      starts_at: z.string(),
      time_precision: z.enum(["date", "exact"]),
      reason: z.string(),
    }),
  ),
});
export const explorerReportSchema = z.object({
  version: z.literal("1.0.0"),
  kind: z.literal("observed_performance"),
  competition: competitionSchema,
  season: z.number(),
  filters: explorerFiltersSchema,
  generated_at: z.string(),
  as_of: z.string(),
  metric_label: z.string(),
  threshold_rule: z.string(),
  primary: metricSampleSchema,
  comparison: metricSampleSchema.nullable(),
  sources: z.array(sourceSchema),
  limitations: z.array(z.string()),
  demo: z.boolean(),
});
export type ExplorerFilters = z.infer<typeof explorerFiltersSchema>;
export type ExplorerReport = z.infer<typeof explorerReportSchema>;
export type MetricSample = z.infer<typeof metricSampleSchema>;
export const savedExplorationsSchema = z
  .array(
    z.object({
      id: z.string().uuid(),
      saved_at: z.string(),
      report: explorerReportSchema,
    }),
  )
  .max(20);
export type SavedExploration = z.infer<typeof savedExplorationsSchema>[number];
