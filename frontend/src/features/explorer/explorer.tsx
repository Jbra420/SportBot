"use client";
import Link from "next/link";
import { useState } from "react";
import type { CompetitionAnalysis } from "@/types/analysis";
import {
  explorerFiltersSchema,
  explorerReportSchema,
  metricLabels,
  sampleLabels,
  venueLabels,
  type ExplorerFilters,
} from "@/types/explorer";
import { useUrlFilters } from "@/hooks/use-url-filters";
import { useApi } from "@/hooks/use-api";
import { useSavedExplorations } from "@/hooks/use-saved-explorations";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Loading } from "@/components/states";
import { formatDate } from "@/lib/utils";
import { downloadReport } from "./export-report";
import { ReportView } from "./report-view";

const FILTER_KEYS = [
  "team",
  "metric",
  "sample",
  "venue",
  "threshold",
  "compare_team",
  "compare_venue",
];
function queryFor(filters: ExplorerFilters) {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(filters))
    if (value !== null && value !== undefined) q.set(key, String(value));
  return q;
}
function SelectFilter({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Record<string, string>;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-2 text-xs text-slate-400">
      {label}
      <select
        className="native-select min-w-0 w-full"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {Object.entries(options).map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Explorer({ data }: { data: CompetitionAnalysis }) {
  const { params, update } = useUrlFilters();
  const [tab, setTab] = useState<"current" | "saved">("current");
  const [selectedSaved, setSelectedSaved] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const bookmarks = useSavedExplorations();
  const team = params.get("team") ?? data.teams[0]?.team.id ?? "";
  const raw = {
    team,
    season: data.season,
    metric: params.get("metric") ?? "total_goals",
    sample: params.get("sample") ?? "last10",
    venue: params.get("venue") ?? "overall",
    threshold: Number(params.get("threshold") ?? 2.5),
    compare_team: params.get("compare_team") || null,
    compare_venue: params.get("compare_venue") ?? "overall",
  };
  const parsed = explorerFiltersSchema.safeParse(raw);
  const request =
    parsed.success && team
      ? `/competitions/${data.competition.id}/explorer?${queryFor(parsed.data)}`
      : null;
  const report = useApi(request, explorerReportSchema);
  const choices = Object.fromEntries(
    data.teams.map((t) => [t.team.id, t.team.name]),
  );
  if (team && !choices[team])
    choices[team] = "Equipo no disponible · elige otro";
  const saved = bookmarks.items.filter((s) => s.report.demo === data.demo);
  const snapshot = saved.find((s) => s.id === selectedSaved);
  function change(key: string, value: string) {
    update({
      [key]: value,
      ...(key === "team" && value === raw.compare_team
        ? { compare_team: null }
        : {}),
    });
    setSaveMessage(null);
  }
  return (
    <Card
      className="min-w-0 p-5 sm:p-6"
      id="explorador"
      data-testid="performance-explorer"
    >
      <div className="section-title">
        <div>
          <h2>Explorador de rendimiento</h2>
          <p>
            Goles de 90 minutos · {data.demo ? "DEMO FICTICIO" : "resultados reales"}
            {" "}· sin conexión externa
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={tab === "current" ? "default" : "outline"}
            onClick={() => setTab("current")}
          >
            Análisis actual
          </Button>
          <Button
            variant={tab === "saved" ? "default" : "outline"}
            onClick={() => setTab("saved")}
          >
            Guardados ({saved.length})
          </Button>
        </div>
      </div>
      {tab === "current" ? (
        <>
          <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <SelectFilter
              label="Equipo del explorador"
              value={team}
              onChange={(v) => change("team", v)}
              options={choices}
            />
            <SelectFilter
              label="Métrica del explorador"
              value={raw.metric}
              onChange={(v) => change("metric", v)}
              options={metricLabels}
            />
            <SelectFilter
              label="Muestra del explorador"
              value={raw.sample}
              onChange={(v) => change("sample", v)}
              options={sampleLabels}
            />
            <SelectFilter
              label="Localía del explorador"
              value={raw.venue}
              onChange={(v) => change("venue", v)}
              options={venueLabels}
            />
            <SelectFilter
              label="Umbral descriptivo"
              value={String(raw.threshold)}
              onChange={(v) => change("threshold", v)}
              options={Object.fromEntries(
                Array.from({ length: 10 }, (_, i) => [
                  String(i + 0.5),
                  String(i + 0.5),
                ]),
              )}
            />
            <SelectFilter
              label="Comparar con otro equipo"
              value={raw.compare_team ?? ""}
              onChange={(v) => change("compare_team", v)}
              options={{
                "": "Sin comparación",
                ...Object.fromEntries(
                  Object.entries(choices).filter(([id]) => id !== team),
                ),
              }}
            />
            {raw.compare_team && (
              <SelectFilter
                label="Localía del equipo comparado"
                value={raw.compare_venue}
                onChange={(v) => change("compare_venue", v)}
                options={venueLabels}
              />
            )}
          </div>
          {!parsed.success && team && (
            <div className="mb-5 text-sm text-amber-300" role="alert">
              Los filtros de la URL no son válidos.{" "}
              <button
                className="text-blue-300 underline"
                onClick={() =>
                  update(
                    Object.fromEntries(FILTER_KEYS.map((key) => [key, null])),
                  )
                }
              >
                Restablecer explorador
              </button>
            </div>
          )}
          {!team ? (
            <EmptyState title="Sin equipos disponibles" />
          ) : report.loading ? (
            <Loading />
          ) : report.error ? (
            <ErrorState message={report.error} retry={report.reload} />
          ) : (
            report.data && (
              <>
                <ReportView report={report.data} />
                <div className="mt-5 flex flex-wrap gap-3">
                  <Button
                    variant="outline"
                    disabled={bookmarks.items.some(
                      (s) =>
                        s.report.generated_at === report.data?.generated_at,
                    )}
                    onClick={() => {
                      if (report.data && bookmarks.save(report.data))
                        setSaveMessage("Captura guardada en este navegador.");
                    }}
                  >
                    Guardar análisis
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      report.data && downloadReport(report.data, "md")
                    }
                  >
                    Exportar informe
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      report.data && downloadReport(report.data, "json")
                    }
                  >
                    Exportar JSON
                  </Button>
                  <Button asChild variant="outline">
                    <Link
                      href={`/asistente?competition=${data.competition.id}&${queryFor(report.data.filters)}`}
                    >
                      Explicar esta muestra
                    </Link>
                  </Button>
                </div>
              </>
            )
          )}
          {saveMessage && (
            <p role="status" className="mt-3 text-sm text-emerald-300">
              {saveMessage}
            </p>
          )}
        </>
      ) : (
        <div className="space-y-5">
          <p className="text-xs leading-5 text-slate-400">
            Capturas locales de este navegador y modo. Conservan resultados,
            fuentes y corte originales. Puedes exportarlas para respaldarlas.
          </p>
          {saved.length ? (
            saved.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 p-4"
              >
                <div>
                  <h3 className="text-sm font-medium">
                    {item.report.primary.team.name} · {item.report.metric_label}
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    {item.report.competition.name} · {item.report.season} ·{" "}
                    {sampleLabels[item.report.filters.sample]} ·{" "}
                    {formatDate(item.saved_at)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setSelectedSaved(item.id)}
                  >
                    Ver captura
                  </Button>
                  <Button asChild variant="outline">
                    <Link
                      href={`/competiciones/${item.report.competition.id}?${queryFor(item.report.filters)}#explorador`}
                      onClick={() => {
                        setTab("current");
                        setSelectedSaved(null);
                        setSaveMessage(null);
                      }}
                    >
                      Consultar de nuevo
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => downloadReport(item.report, "json")}
                  >
                    Exportar captura
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => bookmarks.remove(item.id)}
                  >
                    Retirar guardado
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <EmptyState title="Aún no hay análisis guardados" />
          )}
          {snapshot && <ReportView report={snapshot.report} saved />}
        </div>
      )}
      {bookmarks.error && (
        <p role="alert" className="mt-4 text-sm text-amber-300">
          {bookmarks.error}
        </p>
      )}
    </Card>
  );
}
