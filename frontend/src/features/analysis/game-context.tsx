"use client";
import Link from "next/link";
import { useApi } from "@/hooks/use-api";
import { competitionAnalysisSchema } from "@/types/analysis";
import { ErrorState, Loading } from "@/components/states";
import type { Game } from "@/types/domain";
import { formatEventDate } from "@/lib/utils";
import { TeamComparison } from "./team-comparison";

export function GameContext({
  game,
  window,
  onWindowChange,
}: {
  game: Game;
  window: number;
  onWindowChange: (value: number) => void;
}) {
  const context = useApi(
    `/games/${game.id}/analysis?window=${window}`,
    competitionAnalysisSchema,
  );
  if (context.loading) return <Loading />;
  if (context.error || !context.data)
    return (
      <ErrorState
        message={context.error || "Sin contexto disponible"}
        retry={context.reload}
      />
    );
  const d = context.data;
  const teams = [game.home, game.away].flatMap((t) =>
    d.teams.filter((r) => r.team.id === t.id),
  );
  return (
    <section className="my-6 space-y-4" aria-label="Contexto deportivo previo">
      <div className="text-sm leading-6 text-slate-400">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-slate-200">
            Contexto previo al encuentro
          </h2>
          <select
            className="native-select"
            aria-label="Número de partidos históricos"
            value={window}
            onChange={(e) => onWindowChange(Number(e.target.value))}
          >
            {[5, 10, 20].map((n) => (
              <option key={n} value={n}>
                Forma: últimos {n}
              </option>
            ))}
          </select>
        </div>
        <p>
          Corte:{" "}
          {formatEventDate({
            starts_at: d.as_of,
            time_precision: game.time_precision,
          })}
          . Excluye este partido y observaciones posteriores.
        </p>
        {!d.counts.usable_results && (
          <p className="mt-2">
            Sin resultados disponibles antes del corte. El historial importado
            hoy no permite reconstruir lo que se sabía entonces.
          </p>
        )}
        <Link
          href={`/competiciones/${game.competition.id}`}
          className="mt-2 inline-block text-blue-400"
        >
          Ver análisis completo de la competición →
        </Link>
      </div>
      <TeamComparison teams={teams} fixed />
    </section>
  );
}
