"use client";
import Link from "next/link";
import { useState } from "react";
import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApi } from "@/hooks/use-api";
import { competitionPageSchema, historySchema } from "@/types/domain";
import { formatDate, percent } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DemoNotice,
  EmptyState,
  ErrorState,
  Loading,
} from "@/components/states";
export function PredictionHistory() {
  const [competition, setCompetition] = useState("");
  const [market, setMarket] = useState("");
  const [day, setDay] = useState("");
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ page: String(page), page_size: "20" });
  if (competition) params.set("competition", competition);
  if (market) params.set("market", market);
  if (day) params.set("date", day);
  const history = useApi(`/predictions/history?${params}`, historySchema);
  const competitions = useApi(
    "/competitions?page_size=100",
    competitionPageSchema,
  );
  const e = history.data?.evaluation;
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="section-eyebrow mb-2 text-primary">
            MEMORIA DEL MODELO
          </div>
          <h1>Historial de pronósticos</h1>
          <p>
            Probabilidades originales. Resultados observados. Ninguna edición
            retrospectiva.
          </p>
        </div>
      </div>
      {history.data?.demo && <DemoNotice />}
      <div className="metrics-grid mb-6">
        {[
          {
            label: "Ejecuciones publicadas",
            value: history.data?.total ?? "—",
          },
          { label: "Partidos evaluados", value: e?.observations ?? 0 },
          {
            label: "Brier Score · 1X2",
            value: e?.brier_score?.toFixed(4) ?? "Sin datos",
          },
          {
            label: "Log loss · 1X2",
            value: e?.log_loss?.toFixed(4) ?? "Sin datos",
          },
        ].map((s) => (
          <Card key={s.label} className="metric-card">
            <span className="text-xs text-muted">{s.label}</span>
            <strong className="mt-3">{s.value}</strong>
          </Card>
        ))}
      </div>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap gap-3 border-b border-border p-4">
          <select
            aria-label="Competición del historial"
            className="native-select"
            value={competition}
            onChange={(e) => {
              setCompetition(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Todas las competiciones</option>
            {competitions.data?.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Mercado del historial"
            className="native-select"
            value={market}
            onChange={(e) => {
              setMarket(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Todos los mercados</option>
            {[
              ["home", "Victoria local"],
              ["draw", "Empate"],
              ["away", "Victoria visitante"],
              ["1x", "Doble oportunidad 1X"],
              ["x2", "Doble oportunidad X2"],
              ["12", "Doble oportunidad 12"],
              ["over15", "Más de 1.5"],
              ["over25", "Más de 2.5"],
              ["under25", "Menos de 2.5"],
              ["btts_yes", "Ambos marcan · Sí"],
              ["btts_no", "Ambos marcan · No"],
            ].map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <Input
            type="date"
            aria-label="Fecha de generación"
            className="w-auto"
            value={day}
            onChange={(e) => {
              setDay(e.target.value);
              setPage(1);
            }}
          />
        </div>
        {history.loading ? (
          <div className="p-5">
            <Loading />
          </div>
        ) : history.error ? (
          <ErrorState message={history.error} retry={history.reload} />
        ) : !history.data?.items.length ? (
          <EmptyState
            title="Sin pronósticos publicados"
            message="Genera pronósticos antes del inicio mediante el trabajo predictions."
          />
        ) : (
          <div className="overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th>Encuentro / Generación</th>
                  <th>Mercado y probabilidad original</th>
                  <th>Modelo</th>
                  <th>Resultado</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {history.data.items.map((row) => (
                  <tr key={row.prediction.id}>
                    <td>
                      <Link
                        href={`/partidos/${row.game.id}`}
                        className="font-medium hover:text-primary"
                      >
                        {row.game.home.name}
                        <br />
                        {row.game.away.name}
                      </Link>
                      <small>{formatDate(row.prediction.created_at)}</small>
                    </td>
                    <td>
                      {row.prediction.available ? (
                        <div className="flex max-w-sm flex-wrap gap-1">
                          {row.prediction.markets
                            .filter((m) => !market || m.code === market)
                            .map((m) => (
                              <span
                                key={m.code}
                                className="rounded bg-surface-muted px-2 py-1 text-[10px] text-ink"
                              >
                                {m.label}{" "}
                                <strong className="text-primary">
                                  {percent(m.probability)}
                                </strong>
                                {row.result &&
                                  ` · ${row.result.markets[m.code] ? "✓" : "×"}`}
                              </span>
                            ))}
                        </div>
                      ) : (
                        <span className="text-xs text-muted">
                          {row.prediction.reason}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap text-xs">
                      Poisson
                      <br />
                      <span className="text-muted">
                        v{row.prediction.version}
                      </span>
                    </td>
                    <td>
                      {row.result
                        ? `${row.result.home_score} : ${row.result.away_score}`
                        : "—"}
                    </td>
                    <td>
                      <span className="version-tag">
                        {{
                          pending: "Pendiente",
                          evaluated: "Evaluado",
                          abstained: "Abstención",
                        }[row.state] || row.state}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between gap-3 p-4 text-xs text-muted">
          <span>
            {history.data?.total || 0} ejecuciones · Página {page}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page * 20 >= (history.data?.total || 0)}
              onClick={() => setPage((p) => p + 1)}
            >
              Siguiente
            </Button>
          </div>
        </div>
      </Card>
      <Card className="mt-6 p-6">
        <h2 className="mb-2 font-semibold">Calibración de probabilidades</h2>
        <p className="text-sm text-muted">
          Solo versiones previas al inicio y resultados de 90 minutos. Una
          observación por partido.
        </p>
        {e?.calibration.length ? (
          <div className="mt-5 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart>
                <CartesianGrid stroke="var(--chart-grid)" />
                <XAxis
                  type="number"
                  dataKey="predicted"
                  domain={[0, 1]}
                  name="Probabilidad estimada"
                  tick={{ fill: "var(--chart-label)" }}
                />
                <YAxis
                  type="number"
                  dataKey="observed"
                  domain={[0, 1]}
                  name="Frecuencia observada"
                  tick={{ fill: "var(--chart-label)" }}
                />
                <Tooltip
                  cursor={{ strokeDasharray: "3 3" }}
                  contentStyle={{
                    background: "var(--surface-solid)",
                    color: "var(--foreground)",
                    borderColor: "var(--border)",
                  }}
                />
                <ReferenceLine
                  segment={[
                    { x: 0, y: 0 },
                    { x: 1, y: 1 },
                  ]}
                  stroke="var(--chart-label)"
                  strokeDasharray="5 5"
                />
                <Scatter data={e.calibration} fill="var(--chart-blue)" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState
            title="Esperando suficientes observaciones"
            message="La curva se muestra desde 30 partidos evaluados y al menos 5 observaciones por intervalo."
          />
        )}
        <p className="text-xs leading-5 text-muted">
          {e?.message} Menor Brier y log loss indican mejor ajuste
          probabilístico en la muestra evaluada; no demuestran rentabilidad.
        </p>
      </Card>
    </>
  );
}
