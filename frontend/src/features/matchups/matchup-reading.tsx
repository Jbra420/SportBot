"use client";
import { createContext, useContext, useState } from "react";
import {
  CircleAlert,
  Goal,
  History,
  Info,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { api } from "@/services/api";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { aiStatusSchema } from "@/types/refresh";
import { matchupReadingSchema, type MatchupReading } from "@/types/reading";

/** Game ids cited by the selected AI key; match lists highlight them. */
export const CitedGames = createContext<ReadonlySet<string>>(new Set());
export const useCitedGames = () => useContext(CitedGames);

const kinds = {
  forma: { label: "Forma", icon: TrendingUp },
  goles: { label: "Goles", icon: Goal },
  duelos: { label: "Duelos directos", icon: History },
  contexto: { label: "Contexto", icon: Info },
} as const;

export function MatchupReadingCard({
  homeId,
  awayId,
  cited,
  onCite,
}: {
  homeId: string;
  awayId: string;
  cited: ReadonlySet<string>;
  onCite: (ids: string[]) => void;
}) {
  const status = useApi("/ai/status", aiStatusSchema);
  const [reading, setReading] = useState<MatchupReading | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<number | null>(null);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const result = await api("/matchups/reading", matchupReadingSchema, {
        method: "POST",
        body: JSON.stringify({ home_team: homeId, away_team: awayId }),
      });
      setReading(result);
      setActive(null);
      onCite([]);
      status.reload();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo generar la lectura.",
      );
    } finally {
      setBusy(false);
    }
  }

  function cite(index: number, ids: string[]) {
    const next = active === index ? null : index;
    setActive(next);
    onCite(next === null ? [] : ids);
    if (next !== null && ids[0])
      document
        .querySelector(`[data-game-id="${ids[0]}"]`)
        ?.scrollIntoView?.({ behavior: "smooth", block: "center" });
  }

  const ai = status.data;
  const disabled = ai && !ai.available;
  return (
    <Card className="reading-card" data-testid="matchup-reading">
      <div className="reading-head">
        <span className="reading-icon">
          <Sparkles size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2>Lectura del partido</h2>
          <p>
            Gemini redacta a partir de estos datos; SportBot verifica cada cifra
            y cada cita. Descriptiva: no predice resultados.
          </p>
        </div>
        {!reading && (
          <Button
            type="button"
            onClick={() => void generate()}
            disabled={busy || !!disabled || !ai}
          >
            <Sparkles size={15} />
            {busy ? "Redactando y verificando…" : "Generar lectura"}
          </Button>
        )}
      </div>
      {!reading && ai && (
        <p className="reading-note">
          {disabled
            ? `IA no disponible: ${ai.message}.`
            : `Usa 1 solicitud de IA (hoy ${ai.requests_used}/${ai.requests_limit}); si los datos no cambiaron, se reutiliza sin coste.`}
        </p>
      )}
      {error && (
        <p role="alert" className="reading-error">
          <CircleAlert size={15} aria-hidden="true" /> {error}
        </p>
      )}
      {reading && (
        <div className="reading-body">
          <p className="reading-headline">{reading.headline}</p>
          <ol className="reading-keys">
            {reading.keys.map((key, index) => {
              const kind = kinds[key.kind];
              const KindIcon = kind.icon;
              const pressed =
                active === index && key.game_ids.every((id) => cited.has(id));
              return (
                <li key={`${key.title}-${index}`}>
                  <button
                    type="button"
                    aria-pressed={pressed}
                    className="reading-key"
                    onClick={() => cite(index, key.game_ids)}
                  >
                    <span className="reading-kind">
                      <KindIcon size={13} aria-hidden="true" /> {kind.label}
                    </span>
                    <strong>{key.title}</strong>
                    <span>{key.text}</span>
                    <small>
                      {pressed ? "Ocultar" : "Ver"} {key.game_ids.length}{" "}
                      {key.game_ids.length === 1
                        ? "partido citado"
                        : "partidos citados"}
                    </small>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="reading-limit">
            <Info size={14} aria-hidden="true" /> {reading.limitation}
          </p>
          {reading.discarded > 0 && (
            <details className="reading-discarded">
              <summary>
                {reading.discarded} elementos descartados por la verificación
              </summary>
              <ul>
                {reading.discarded_reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </details>
          )}
          <p className="reading-meta">
            Generado por IA · {reading.model} · {formatDate(reading.created_at)}
            {reading.reused ? " · reutilizada (datos sin cambios)" : ""} · corte{" "}
            {formatDate(reading.as_of)}
          </p>
        </div>
      )}
    </Card>
  );
}
