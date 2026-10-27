"use client";
import { useRef, useState } from "react";
import { Calculator, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { api } from "@/services/api";
import {
  accumulatorSchema,
  accumulatorResultSchema,
  gamePageSchema,
  predictionSchema,
  type AccumulatorResult,
} from "@/types/domain";
import { localDate, percent, formatDate } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DemoNotice, ErrorState } from "@/components/states";
type Row = { key: string; game_id: string; market: string; odds: string };
function SelectionRow({
  row,
  index,
  games,
  onChange,
  onRemove,
}: {
  row: Row;
  index: number;
  games: NonNullable<ReturnType<typeof gamePageSchema.parse>>["items"];
  onChange: (row: Row) => void;
  onRemove: () => void;
}) {
  const prediction = useApi(
    row.game_id ? `/games/${row.game_id}/predictions` : null,
    predictionSchema,
  );
  return (
    <div className="selection-row">
      <span className="selection-number">{index + 1}</span>
      <label>
        Partido
        <select
          aria-label={`Partido selección ${index + 1}`}
          className="native-select w-full"
          value={row.game_id}
          onChange={(e) =>
            onChange({ ...row, game_id: e.target.value, market: "" })
          }
        >
          <option value="">Seleccionar partido</option>
          {games.map((g) => (
            <option key={g.id} value={g.id}>
              {g.home.name} — {g.away.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Mercado
        <select
          aria-label={`Mercado selección ${index + 1}`}
          className="native-select w-full"
          disabled={!row.game_id}
          value={row.market}
          onChange={(e) => onChange({ ...row, market: e.target.value })}
        >
          <option value="">Seleccionar mercado</option>
          {prediction.data?.markets.map((m) => (
            <option key={m.code} value={m.code}>
              {m.label} · {percent(m.probability)}
            </option>
          ))}
        </select>
        {row.game_id && prediction.data && !prediction.data.available && (
          <span className="text-amber-400">{prediction.data.reason}</span>
        )}
      </label>
      <label>
        Cuota decimal
        <Input
          type="number"
          step="0.01"
          min="1.01"
          max="1000"
          aria-label={`Cuota selección ${index + 1}`}
          placeholder="1.85"
          value={row.odds}
          onChange={(e) => onChange({ ...row, odds: e.target.value })}
        />
      </label>
      <Button
        variant="ghost"
        size="icon"
        onClick={onRemove}
        aria-label={`Eliminar selección ${index + 1}`}
      >
        <Trash2 size={16} />
      </Button>
    </div>
  );
}
export function Accumulator() {
  const [day, setDay] = useState(localDate);
  const games = useApi(
    `/games?date=${day}&status=scheduled&page_size=100`,
    gamePageSchema,
  );
  const [rows, setRows] = useState<Row[]>([
    { key: "first", game_id: "", market: "", odds: "" },
  ]);
  const [stake, setStake] = useState("10");
  const [result, setResult] = useState<AccumulatorResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const revision = useRef(0);
  function invalidate() {
    revision.current += 1;
    setResult(null);
    setError(null);
  }
  async function calculate() {
    const parsed = accumulatorSchema.safeParse({
      selections: rows.map(({ game_id, market, odds }) => ({
        game_id,
        market,
        odds,
      })),
      stake,
    });
    if (!parsed.success) {
      setError(
        parsed.error.issues.some((i) => i.path.includes("odds"))
          ? "Las cuotas deben ser mayores que 1 y hasta 1000."
          : "Selecciona partido y mercado en cada fila, sin duplicados, e introduce un importe positivo.",
      );
      return;
    }
    setBusy(true);
    const current = revision.current;
    setError(null);
    try {
      const response = await api(
        "/accumulators/analyze",
        accumulatorResultSchema,
        {
          method: "POST",
          body: JSON.stringify(parsed.data),
        },
      );
      if (current === revision.current) setResult(response);
    } catch (e) {
      if (current === revision.current)
        setError(e instanceof Error ? e.message : "No se pudo calcular");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="section-eyebrow mb-2 text-blue-400">
            LABORATORIO DE CUOTAS
          </div>
          <h1>Simulador de combinadas</h1>
          <p>
            Compara cuotas manuales con el modelo y explora retornos
            potenciales.
          </p>
        </div>
        <Input
          className="w-auto"
          type="date"
          aria-label="Fecha de selecciones"
          value={day}
          onChange={(e) => {
            if (e.target.value) {
              setDay(e.target.value);
              setRows([
                { key: crypto.randomUUID(), game_id: "", market: "", odds: "" },
              ]);
              invalidate();
            }
          }}
        />
      </div>
      {games.data?.demo && <DemoNotice />}
      {games.error && <ErrorState message={games.error} retry={games.reload} />}
      <div className="accumulator-grid">
        <Card className="p-6">
          <div className="section-title">
            <div>
              <h2>Tus selecciones</h2>
              <p>
                Cuotas introducidas por ti · sin conexión con casas de apuestas
              </p>
            </div>
            <span className="version-tag">{rows.length} / 12</span>
          </div>
          <div className="space-y-4">
            {rows.map((row, index) => (
              <SelectionRow
                key={row.key}
                row={row}
                index={index}
                games={games.data?.items || []}
                onChange={(value) => {
                  setRows((r) => r.map((v) => (v.key === row.key ? value : v)));
                  invalidate();
                }}
                onRemove={() => {
                  setRows((r) => r.filter((v) => v.key !== row.key));
                  invalidate();
                }}
              />
            ))}
          </div>
          <Button
            variant="outline"
            className="mt-5"
            disabled={rows.length >= 12}
            onClick={() => {
              setRows((r) => [
                ...r,
                { key: crypto.randomUUID(), game_id: "", market: "", odds: "" },
              ]);
              invalidate();
            }}
          >
            <Plus size={15} />
            Añadir selección
          </Button>
          <div className="mt-7 border-t border-slate-800 pt-5">
            <label className="mb-2 block text-sm" htmlFor="stake">
              Importe simulado (unidades)
            </label>
            <Input
              id="stake"
              className="max-w-52"
              type="number"
              value={stake}
              min="0.01"
              step="0.01"
              onChange={(e) => {
                setStake(e.target.value);
                invalidate();
              }}
            />
          </div>
          {error && (
            <p role="alert" className="mt-4 text-sm text-amber-400">
              {error}
            </p>
          )}
          <Button
            onClick={calculate}
            disabled={busy || !rows.length}
            className="mt-5"
          >
            <Calculator size={16} />
            {busy ? "Calculando…" : "Analizar combinada"}
          </Button>
        </Card>
        <Card className="h-fit p-6">
          <h2 className="mb-5 font-semibold">Resultado de la simulación</h2>
          {result ? (
            <>
              <div className="simulation-total">
                <span>Producto aritmético de cuotas manuales</span>
                <strong>{result.total_odds.toFixed(2)}</strong>
              </div>
              <div className="coverage-line">
                <span>Retorno bruto potencial</span>
                <strong>{result.gross_return.toFixed(2)} u.</strong>
              </div>
              <div className="coverage-line">
                <span>Beneficio neto potencial</span>
                <strong className="text-emerald-400">
                  +{result.net_profit.toFixed(2)} u.
                </strong>
              </div>
              <div className="coverage-line">
                <span>Probabilidad conjunta</span>
                <strong>Sin estimación</strong>
              </div>
              <div className="coverage-line">
                <span>Cuota justa conjunta</span>
                <strong>Sin estimación</strong>
              </div>
              <div className="mt-5 space-y-4">
                {result.selections.map((s, i) => (
                  <div
                    key={i}
                    className="rounded-lg bg-slate-950/50 p-3 text-xs"
                  >
                    <strong>{s.label}</strong>
                    <p className="mt-1 text-slate-500">{s.game}</p>
                    <p className="mt-3 text-slate-400">
                      Implícita: {percent(s.implied_probability)} · Modelo:{" "}
                      {percent(s.model_probability)}
                    </p>
                    <p className="mt-1 text-slate-400">
                      Cuota justa individual:{" "}
                      {s.fair_odds?.toFixed(2) ?? "sin estimación"} · teórica,
                      margen cero.
                    </p>
                    <p className="mt-1 text-slate-500">
                      Cuota manual sin verificar · ingreso{" "}
                      {formatDate(s.odds_observed_at)}
                    </p>
                    <p className="mt-1 text-slate-400">
                      EV teórico individual:{" "}
                      {(s.theoretical_ev_per_unit * 100).toFixed(1)}% por unidad
                    </p>
                    <p className="mt-2 text-slate-500">
                      Modelo experimental. Comparar con su propia cuota justa da
                      EV cero por construcción, sin evidencia independiente de
                      valor.
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-5 space-y-3">
                {result.warnings.map((w) => (
                  <p className="text-xs leading-5 text-amber-300/90" key={w}>
                    {w}
                  </p>
                ))}
              </div>
            </>
          ) : (
            <p className="py-8 text-sm leading-6 text-slate-400">
              Añade tus selecciones e introduce las cuotas para calcular el
              resultado.
            </p>
          )}
          <div className="mt-5 flex gap-2 border-t border-slate-800 pt-4 text-xs leading-5 text-slate-500">
            <TriangleAlert size={16} className="shrink-0" />
            No hay estimación conjunta fiable. El simulador no permite realizar
            apuestas ni gestiona dinero.
          </div>
        </Card>
      </div>
    </>
  );
}
