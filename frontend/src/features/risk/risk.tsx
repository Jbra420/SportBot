"use client";
import { useRef, useState } from "react";
import { useApi } from "@/hooks/use-api";
import { api } from "@/services/api";
import { gamePageSchema, predictionSchema, type Game } from "@/types/domain";
import { riskComparisonSchema, type RiskComparison } from "@/types/risk";
import { localDate } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DemoNotice,
  EmptyState,
  ErrorState,
  Loading,
} from "@/components/states";
import { RiskCard } from "./risk-card";

type Row = { key: string; game_id: string; market: string };
function RiskSelection({
  row,
  index,
  games,
  onChange,
  onRemove,
}: {
  row: Row;
  index: number;
  games: Game[];
  onChange: (row: Row) => void;
  onRemove: () => void;
}) {
  const forecast = useApi(
    row.game_id ? `/games/${row.game_id}/predictions` : null,
    predictionSchema,
  );
  return (
    <div className="grid gap-3 rounded-lg bg-slate-950/40 p-4 sm:grid-cols-[1fr_1fr_auto]">
      <label className="text-xs text-slate-400">
        Partido {index + 1}
        <select
          className="native-select mt-2 w-full"
          aria-label={`Partido análisis ${index + 1}`}
          value={row.game_id}
          onChange={(e) =>
            onChange({ ...row, game_id: e.target.value, market: "" })
          }
        >
          <option value="">Selecciona un encuentro</option>
          {games.map((g) => (
            <option value={g.id} key={g.id}>
              {g.home.name} — {g.away.name}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs text-slate-400">
        Mercado y selección
        <select
          className="native-select mt-2 w-full"
          aria-label={`Mercado análisis ${index + 1}`}
          value={row.market}
          disabled={!row.game_id || forecast.loading}
          onChange={(e) => onChange({ ...row, market: e.target.value })}
        >
          <option value="">Selecciona un mercado</option>
          {forecast.data?.markets.map((m) => (
            <option value={m.code} key={m.code}>
              {m.label}
            </option>
          ))}
          {forecast.data && !forecast.data.markets.length && (
            <option value="home">
              Victoria local · consultar ausencia de datos
            </option>
          )}
        </select>
      </label>
      <Button
        variant="ghost"
        className="self-end"
        aria-label={`Eliminar análisis ${index + 1}`}
        onClick={onRemove}
      >
        Quitar
      </Button>
      {forecast.error && (
        <ErrorState message={forecast.error} retry={forecast.reload} />
      )}
      {forecast.data && !forecast.data.available && (
        <p className="text-xs text-amber-300 sm:col-span-3">
          {forecast.data.reason} Puedes consultar por qué no es evaluable.
        </p>
      )}
    </div>
  );
}

export function RiskAnalysis() {
  const [day, setDay] = useState(localDate);
  const [page, setPage] = useState(1);
  const games = useApi(
    `/games?date=${day}&page=${page}&page_size=50`,
    gamePageSchema,
  );
  const [rows, setRows] = useState<Row[]>([
    { key: "first", game_id: "", market: "" },
  ]);
  const [result, setResult] = useState<RiskComparison | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const revision = useRef(0);
  function invalidate() {
    revision.current += 1;
    setResult(null);
    setError(null);
  }
  async function analyze() {
    if (rows.some((r) => !r.game_id || !r.market) || !rows.length) {
      setError("Selecciona partido y mercado en cada fila.");
      return;
    }
    if (
      new Set(rows.map((r) => `${r.game_id}:${r.market}`)).size !== rows.length
    ) {
      setError("No repitas la misma selección.");
      return;
    }
    const current = revision.current;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const data = await api("/risk/analyze", riskComparisonSchema, {
        method: "POST",
        body: JSON.stringify({
          selections: rows.map(({ game_id, market }) => ({ game_id, market })),
        }),
      });
      if (current === revision.current) setResult(data);
    } catch (e) {
      if (current === revision.current)
        setError(e instanceof Error ? e.message : "Error de análisis");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="section-eyebrow mb-2 text-blue-400">
            ESCENARIOS Y EVIDENCIA
          </div>
          <h1>Análisis de riesgo</h1>
          <p>
            Elige hasta cuatro selecciones. Compara su fundamento y sus límites,
            sin ranking de apuestas.
          </p>
        </div>
        <Input
          type="date"
          className="w-auto"
          aria-label="Fecha de análisis"
          value={day}
          onChange={(e) => {
            if (e.target.value) {
              setDay(e.target.value);
              setPage(1);
              setRows([{ key: "first", game_id: "", market: "" }]);
              invalidate();
            }
          }}
        />
      </div>
      {games.data?.demo && <DemoNotice />}
      <Card className="mb-5 p-5">
        <p className="text-sm leading-6 text-slate-300">
          La probabilidad de que falle un escenario es distinta de la
          incertidumbre de la estimación. Todas las estimaciones actuales son
          experimentales. Las cuotas justas son teóricas y de margen cero.
        </p>
      </Card>
      {games.loading ? (
        <Loading />
      ) : games.error ? (
        <ErrorState message={games.error} retry={games.reload} />
      ) : !games.data?.items.length ? (
        <EmptyState
          title="Sin encuentros para analizar"
          message="Ajusta la fecha. En modo real, configura y sincroniza la liga desde el backend; no se sustituye por datos ficticios."
        />
      ) : (
        <Card className="p-5">
          <h2 className="mb-4 font-semibold">Selecciones a comparar</h2>
          <div className="space-y-3">
            {rows.map((row, i) => (
              <RiskSelection
                row={row}
                index={i}
                games={games.data!.items}
                key={row.key}
                onChange={(r) => {
                  setRows((items) =>
                    items.map((v) => (v.key === r.key ? r : v)),
                  );
                  invalidate();
                }}
                onRemove={() => {
                  setRows((items) => items.filter((v) => v.key !== row.key));
                  invalidate();
                }}
              />
            ))}
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button
              variant="outline"
              disabled={rows.length >= 4 || busy}
              onClick={() => {
                setRows((items) => [
                  ...items,
                  { key: crypto.randomUUID(), game_id: "", market: "" },
                ]);
                invalidate();
              }}
            >
              Añadir escenario
            </Button>
            <Button disabled={busy || !rows.length} onClick={analyze}>
              {busy ? "Analizando…" : "Analizar riesgo"}
            </Button>
          </div>
          {error && (
            <p role="alert" className="mt-4 text-sm text-amber-300">
              {error}
            </p>
          )}
          {games.data.total > 50 && (
            <div className="mt-4 flex gap-3">
              <Button
                variant="outline"
                disabled={page === 1 || busy}
                onClick={() => {
                  setPage((p) => p - 1);
                  setRows([]);
                  invalidate();
                }}
              >
                Anterior
              </Button>
              <span>Página {page}</span>
              <Button
                variant="outline"
                disabled={page * 50 >= games.data.total || busy}
                onClick={() => {
                  setPage((p) => p + 1);
                  setRows([]);
                  invalidate();
                }}
              >
                Siguiente
              </Button>
            </div>
          )}
        </Card>
      )}
      {result && (
        <section aria-label="Resultado del análisis" className="mt-5 space-y-5">
          <Card className="p-5">
            <h2 className="font-semibold">
              {result.items.length} selecciones · comparación descriptiva
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              {result.comparison_message}
            </p>
            <p className="mt-2 text-xs text-slate-400">
              {result.comparable
                ? "Mismo snapshot y familia de mercado: alternativas comparables."
                : "Muestras o mercados diferentes: no se establece un orden de riesgo."}
            </p>
            <p className="mt-3 text-sm text-slate-300">
              Probabilidad y cuota justa conjuntas: sin estimación.
            </p>
            {result.warnings.map((w) => (
              <p key={w} className="mt-2 text-xs leading-5 text-amber-300">
                {w}
              </p>
            ))}
          </Card>
          {result.items.map((r) => (
            <RiskCard report={r} key={r.id} saved />
          ))}
        </section>
      )}
    </>
  );
}
