import { z } from "zod";
import { sourceSchema } from "@/types/domain";

export const riskSchema = z.object({
  id: z.string().uuid(),
  risk_version: z.string(),
  game_id: z.string().uuid(),
  event: z.string(),
  market: z.string(),
  label: z.string(),
  rules: z.string(),
  assessed_at: z.string(),
  prediction_id: z.string().uuid().nullable(),
  model: z.string(),
  model_version: z.string(),
  prediction_created_at: z.string().nullable(),
  available: z.boolean(),
  reason: z.string().nullable(),
  probability: z.number().min(0).max(1).nullable(),
  failure_probability: z.number().min(0).max(1).nullable(),
  fair_odds: z.number().positive().nullable(),
  odds_basis: z.string(),
  uncertainty: z.string(),
  evidence: z.object({
    league_games: z.number(),
    home_at_home: z.number(),
    away_at_away: z.number(),
    first_event_at: z.string().nullable(),
    last_event_at: z.string().nullable(),
    latest_observed_at: z.string().nullable(),
    age_days: z.number().nullable(),
    coverage: z.record(z.string(), z.unknown()),
    scope: z.string(),
  }),
  validation: z.object({
    status: z.literal("experimental"),
    message: z.string(),
    observations: z.number(),
    brier_score: z.number().nullable(),
    log_loss: z.number().nullable(),
    demo: z.boolean(),
  }),
  observed_for: z.array(z.string()),
  observed_against: z.array(z.string()),
  limitations: z.array(z.string()),
  sources: z.array(sourceSchema),
  demo: z.boolean(),
});
export const riskComparisonSchema = z.object({
  items: z.array(riskSchema),
  comparable: z.boolean(),
  comparison_message: z.string(),
  joint_probability: z.null(),
  joint_fair_odds: z.null(),
  warnings: z.array(z.string()),
});
export type Risk = z.infer<typeof riskSchema>;
export type RiskComparison = z.infer<typeof riskComparisonSchema>;
