import { z } from "zod";

const refreshTeamSchema = z.object({
  team_id: z.string().uuid(),
  name: z.string(),
  status: z.enum(["updated", "cached", "unlinked", "error"]),
  message: z.string(),
  observed_at: z.string().nullable(),
  games_saved: z.number().int(),
  already_stored: z.number().int(),
  skipped: z.array(z.string()),
});

export const refreshReportSchema = z.object({
  provider: z.literal("football-data"),
  teams: z.array(refreshTeamSchema),
  head_to_head: z.object({
    status: z.enum(["updated", "cached", "no_reference", "skipped", "error"]),
    message: z.string(),
    observed_at: z.string().nullable(),
    games_saved: z.number().int(),
    already_stored: z.number().int(),
  }),
  requests_used: z.number().int(),
  daily_budget: z.number().int(),
  cache_hours: z.number().int(),
  finished_at: z.string(),
});

export const providerStatusSchema = z.object({
  provider: z.literal("football-data"),
  available: z.boolean(),
  message: z.string(),
  linked_teams: z.number().int(),
  daily_budget: z.number().int(),
  used_today: z.number().int(),
  cache_hours: z.number().int(),
});

export type RefreshReport = z.infer<typeof refreshReportSchema>;
export type ProviderStatus = z.infer<typeof providerStatusSchema>;

export const aiStatusSchema = z.object({
  provider: z.literal("gemini"),
  available: z.boolean(),
  message: z.string(),
  model: z.string(),
  day: z.string(),
  requests_used: z.number().int(),
  requests_limit: z.number().int(),
  requests_per_minute: z.number().int(),
  tokens_used: z.number().int(),
  tokens_limit: z.number().int(),
  remote_exhausted: z.boolean(),
  resets_at: z.string(),
});
export type AIStatus = z.infer<typeof aiStatusSchema>;
