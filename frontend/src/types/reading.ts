import { z } from "zod";
import { sourceSchema, teamSchema } from "@/types/domain";

export const matchupReadingSchema = z.object({
  id: z.string().uuid(),
  version: z.string(),
  prompt_version: z.string(),
  created_at: z.string(),
  as_of: z.string(),
  model: z.string(),
  reused: z.boolean(),
  ai_generated: z.literal(true),
  home: teamSchema,
  away: teamSchema,
  fingerprint: z.string(),
  headline: z.string(),
  keys: z.array(
    z.object({
      title: z.string(),
      text: z.string(),
      kind: z.enum(["forma", "duelos", "goles", "contexto"]),
      refs: z.array(z.string()),
      game_ids: z.array(z.string().uuid()),
    }),
  ),
  limitation: z.string(),
  discarded: z.number().int(),
  discarded_reasons: z.array(z.string()),
  tokens: z.object({ prompt: z.number().int(), output: z.number().int() }),
  sources: z.array(sourceSchema),
  demo: z.boolean(),
});
export type MatchupReading = z.infer<typeof matchupReadingSchema>;
