import Link from "next/link";
import type { ExplorerReport, MetricSample } from "@/types/explorer";
import { sampleLabels, venueLabels } from "@/types/explorer";
import { Card } from "@/components/ui/card";
import { formatDate, formatEventDate, percent } from "@/lib/utils";
import { PerformanceChart } from "./performance-chart";

function SampleView({
  sample,
  report,
  index,
}: {
  sample: MetricSample;
  report: ExplorerReport;
  index: number;
}) {
  const p = sample.performance,
    s = sample.season_performance;
  return (
    <section
      className="min-w-0 space-y-4"
      data-testid={`explorer-sample-${index}`}
    >
      <div>
        <h3 className="text-lg font-semibold">{sample.team.name}</h3>
        <p className="mt-1 text-xs text-slate-400">
          {venueLabels[sample.venue]} · {sampleLabels[report.filters.sample]} ·{" "}
          {report.metric_label}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          ["Muestra válida", `${sample.n} / ${sample.selected_games}`],
          ["Media", sample.mean?.toFixed(2) ?? "Sin muestra"],
          ["Mediana", sample.median?.toFixed(2) ?? "Sin muestra"],
          ["Por encima", `${sample.above_count} de ${sample.n}`],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-lg border border-slate-800 bg-slate-950/30 p-4"
          >
            <p className="text-xs text-slate-400">{label}</p>
            <strong className="mt-2 block text-xl">{value}</strong>
          </div>
        ))}
      </div>
      <p className="text-sm leading-6 text-slate-300">
        Umbral {report.filters.threshold}: {sample.above_count} por encima y{" "}
        {sample.below_count} por debajo. Frecuencia observada:{" "}
        {sample.observed_above_rate === null
          ? "sin muestra"
          : percent(sample.observed_above_rate)}
        .{" "}
        <strong className="font-medium text-blue-300">
          No es probabilidad futura.
        </strong>
      </p>
      {sample.requested_size !== null &&
        sample.selected_games < sample.requested_size && (
          <p className="text-xs text-amber-300">
            Se solicitaron {sample.requested_size} encuentros, pero solo hay{" "}
            {sample.selected_games} finalizados observados para esta localía.
          </p>
        )}
      {sample.excluded_games > 0 && (
        <p className="text-xs text-amber-300">
          {sample.excluded_games} encuentros seleccionados sin resultado
          reglamentario utilizable. No se sustituyen por ceros ni por otros
          encuentros.
        </p>
      )}
      <PerformanceChart sample={sample} threshold={report.filters.threshold} />
      <details className="rounded-lg border border-slate-800 p-4 text-xs">
        <summary className="cursor-pointer text-slate-200">
          Ver datos de la muestra y temporada
        </summary>
        <div className="mt-3 overflow-x-auto">
          <table>
            <caption className="sr-only">
              Estadísticas calculadas sobre la muestra elegida y la temporada de
              la misma localía
            </caption>
            <thead>
              <tr>
                <th>Periodo</th>
                <th>PJ</th>
                <th>G/E/P</th>
                <th>GF</th>
                <th>GC</th>
                <th>GF/PJ</th>
                <th>GC/PJ</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Muestra", p],
                ["Temporada", s],
              ].map(
                ([label, stat]) =>
                  typeof stat !== "string" && (
                    <tr key={String(label)}>
                      <th scope="row">{String(label)}</th>
                      <td>{stat.played}</td>
                      <td>
                        {stat.wins}/{stat.draws}/{stat.losses}
                      </td>
                      <td>{stat.goals_for}</td>
                      <td>{stat.goals_against}</td>
                      <td>{stat.goals_for_per_game?.toFixed(2) ?? "—"}</td>
                      <td>{stat.goals_against_per_game?.toFixed(2) ?? "—"}</td>
                    </tr>
                  ),
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-slate-400">
          Rango observado de la métrica: {sample.minimum ?? "—"} a{" "}
          {sample.maximum ?? "—"}. Finalizados observados disponibles:{" "}
          {sample.available_finished}. Observaciones posteriores excluidas:{" "}
          {sample.unavailable_observations}.
        </p>
      </details>
      <details className="rounded-lg border border-slate-800 p-4 text-xs">
        <summary className="cursor-pointer text-slate-200">
          Historial exacto, fechas y fuentes
        </summary>
        <div className="mt-3 overflow-x-auto">
          <table>
            <caption className="sr-only">
              Valores de cada barra, del más antiguo al más reciente
            </caption>
            <thead>
              <tr>
                <th>Fecha y rival</th>
                <th>Localía</th>
                <th>GF–GC</th>
                <th>Valor</th>
                <th>Umbral</th>
              </tr>
            </thead>
            <tbody>
              {sample.points.map((point) => (
                <tr key={point.game_id}>
                  <td>
                    <Link
                      href={`/partidos/${point.game_id}`}
                      className="text-blue-300"
                    >
                      {formatEventDate(point)} · {point.opponent.name}
                    </Link>
                    <small>
                      {point.source.name} · observado{" "}
                      {formatDate(point.source.updated_at)}
                    </small>
                  </td>
                  <td>{venueLabels[point.venue]}</td>
                  <td>
                    {point.goals_for}–{point.goals_against}
                  </td>
                  <td>{point.value}</td>
                  <td>{point.above ? "Por encima" : "Por debajo"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {sample.excluded.map((e) => (
          <p key={e.game_id} className="mt-3 text-amber-300">
            {formatEventDate(e)}: {e.reason}.{" "}
            <Link className="text-blue-300" href={`/partidos/${e.game_id}`}>
              Ver encuentro
            </Link>
          </p>
        ))}
      </details>
    </section>
  );
}

export function ReportView({
  report,
  saved = false,
}: {
  report: ExplorerReport;
  saved?: boolean;
}) {
  return (
    <div
      className="min-w-0 space-y-5"
      data-testid={saved ? "saved-explorer-report" : "explorer-report"}
    >
      <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-4 text-xs leading-6 text-slate-300">
        <strong className="text-blue-300">
          {saved
            ? "Captura guardada · no recalculada"
            : "Análisis descriptivo local"}
        </strong>
        <p>
          {report.competition.name} · temporada {report.season} ·{" "}
          {report.demo ? "DEMO FICTICIO" : "Datos reales almacenados"}. Corte:{" "}
          {formatDate(report.as_of)}. Versión {report.version}.
        </p>
        <p>{report.threshold_rule}</p>
      </div>
      <SampleView sample={report.primary} report={report} index={0} />
      {report.comparison && (
        <Card className="min-w-0 p-5">
          <p className="mb-5 text-xs leading-5 text-slate-400">
            Comparación con la misma métrica, periodo y umbral. La localía y los
            rivales pueden ser distintos; no establece un ranking predictivo.
          </p>
          <SampleView sample={report.comparison} report={report} index={1} />
        </Card>
      )}
      <details className="rounded-lg border border-slate-800 p-4 text-xs leading-6 text-slate-400">
        <summary className="cursor-pointer text-slate-200">
          Fuentes y límites del análisis
        </summary>
        {report.sources.map((source) => (
          <p key={source.id} className="mt-3">
            {source.url ? (
              <a
                href={source.url}
                target="_blank"
                rel="noreferrer"
                className="text-blue-300"
              >
                {source.name} ↗
              </a>
            ) : (
              source.name
            )}{" "}
            · observado {formatDate(source.updated_at)}
          </p>
        ))}
        <ul className="mt-4 list-disc space-y-2 pl-5">
          {report.limitations.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}
