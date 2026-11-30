import { z } from "zod";

export const sourceSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string().nullable(),
  updated_at: z.string(),
  demo: z.boolean(),
});
export const teamSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  short_name: z.string(),
  color: z.string(),
  external_id: z.number().nullable(),
  crest: z.string().url().nullable().optional(),
});
export const competitionSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  country: z.string(),
  sport: z.string(),
  season: z.number(),
  external_id: z.number().nullable(),
  coverage: z.record(z.string(), z.unknown()),
  demo: z.boolean(),
});
export const gameSchema = z.object({
  id: z.string().uuid(),
  sport: z.string(),
  competition: competitionSchema,
  home: teamSchema,
  away: teamSchema,
  starts_at: z.string(),
  time_precision: z.enum(["exact", "date"]).default("exact"),
  status: z.enum(["scheduled", "live", "finished", "postponed", "cancelled"]),
  home_score: z.number().nullable(),
  away_score: z.number().nullable(),
  regulation_home: z.number().nullable(),
  regulation_away: z.number().nullable(),
  finished_at: z.string().nullable(),
  elapsed: z.number().nullable(),
  venue: z.string().nullable(),
  external_id: z.number().nullable(),
  source: sourceSchema,
});
export const marketSchema = z.object({
  code: z.string(),
  label: z.string(),
  probability: z.number().min(0).max(1),
});
export const predictionSchema = z.object({
  id: z.string(),
  game_id: z.string(),
  model: z.string(),
  version: z.string(),
  created_at: z.string(),
  available: z.boolean(),
  reason: z.string().nullable(),
  markets: z.array(marketSchema),
  expected_goals: z.record(z.string(), z.number()),
  scores: z.array(
    z.object({ home: z.number(), away: z.number(), probability: z.number() }),
  ),
  warnings: z.array(z.string()),
  sources: z.array(sourceSchema),
  demo: z.boolean(),
});
export const gamePageSchema = z.object({
  items: z.array(gameSchema),
  total: z.number(),
  page: z.number(),
  page_size: z.number(),
  updated_at: z.string().nullable(),
  demo: z.boolean(),
});
export const competitionPageSchema = z.object({
  items: z.array(competitionSchema),
  total: z.number(),
  demo: z.boolean(),
});
export const healthSchema = z.object({
  status: z.string(),
  demo: z.boolean(),
  timezone: z.string(),
  server_time: z.string(),
  storage: z.string(),
  external_services_enabled: z.boolean().default(false),
  assistant: z
    .object({
      mode: z.enum(["local", "openai", "gemini", "disabled"]),
      available: z.boolean(),
    })
    .default({ mode: "disabled", available: false }),
  data: z.object({
    stored_games: z.number().default(0),
    mode: z.enum(["demo", "live"]),
    league: z.number(),
    season: z.number(),
    message: z.string(),
  }),
  providers: z.object({
    football: z.string(),
    openai: z.string(),
    nba: z.string(),
  }),
});
export const detailSchema = z.object({
  items: z.array(z.record(z.string(), z.unknown())),
  available: z.boolean(),
  message: z.string().nullable(),
  source: sourceSchema,
});
const teamFormSchema = z.object({
  team_id: z.string(),
  recent: z.array(gameSchema),
  home: z.object({
    games: z.number(),
    goals_for: z.number(),
    goals_against: z.number(),
    goals_per_game: z.number().nullable(),
  }),
  away: z.object({
    games: z.number(),
    goals_for: z.number(),
    goals_against: z.number(),
    goals_per_game: z.number().nullable(),
  }),
});
export const formSchema = z.object({
  home: teamFormSchema,
  away: teamFormSchema,
  head_to_head: z.array(gameSchema),
  source: sourceSchema,
});
export const evaluationSchema = z.object({
  observations: z.number(),
  brier_score: z.number().nullable(),
  log_loss: z.number().nullable(),
  calibration: z.array(
    z.object({
      predicted: z.number(),
      observed: z.number(),
      count: z.number(),
    }),
  ),
  message: z.string(),
});
export const historySchema = z.object({
  items: z.array(
    z.object({
      prediction: predictionSchema,
      game: gameSchema,
      state: z.string(),
      result: z
        .object({
          home_score: z.number(),
          away_score: z.number(),
          markets: z.record(z.string(), z.boolean()),
        })
        .nullable(),
    }),
  ),
  total: z.number(),
  page: z.number(),
  page_size: z.number(),
  demo: z.boolean(),
  evaluation: evaluationSchema,
});
export const selectionSchema = z.object({
  game_id: z.string().uuid(),
  market: z.string().min(1),
  odds: z.coerce.number().gt(1).max(1000),
});
export const accumulatorSchema = z
  .object({
    selections: z.array(selectionSchema).min(1).max(12),
    stake: z.coerce.number().positive().max(100000),
  })
  .refine(
    (v) =>
      new Set(v.selections.map((s) => `${s.game_id}:${s.market}`)).size ===
      v.selections.length,
    { message: "No repitas la misma selección." },
  );
export const accumulatorResultSchema = z.object({
  total_odds: z.number(),
  gross_return: z.number(),
  net_profit: z.number(),
  joint_probability: z.number().nullable(),
  joint_fair_odds: z.number().nullable(),
  warnings: z.array(z.string()),
  selections: z.array(
    z.object({
      game: z.string(),
      label: z.string(),
      implied_probability: z.number(),
      model_probability: z.number(),
      theoretical_ev_per_unit: z.number(),
      fair_odds: z.number().nullable(),
      odds_origin: z.literal("manual"),
      odds_observed_at: z.string(),
      demo: z.boolean(),
    }),
  ),
});
export const chatSchema = z.object({
  mode: z.enum(["local", "openai", "gemini"]).default("openai"),
  thread_id: z.string(),
  message: z.string(),
  sources: z.array(sourceSchema),
  tool_calls: z.number(),
  updated_at: z.string(),
});
export type Game = z.infer<typeof gameSchema>;
export type Source = z.infer<typeof sourceSchema>;
export type Team = z.infer<typeof teamSchema>;
export type Competition = z.infer<typeof competitionSchema>;
export type Prediction = z.infer<typeof predictionSchema>;
export type GamePage = z.infer<typeof gamePageSchema>;
export type History = z.infer<typeof historySchema>;
export type Form = z.infer<typeof formSchema>;
export type Detail = z.infer<typeof detailSchema>;
export type AccumulatorResult = z.infer<typeof accumulatorResultSchema>;

export type Player = {
  id: string;
  name: string;
  sport: "football" | "basketball";
  team_id: string | null;
  external_id: string | null;
};
