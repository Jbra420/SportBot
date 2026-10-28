import {
  type ExplorerReport,
  sampleLabels,
  venueLabels,
} from "@/types/explorer";
import { formatEventDate } from "@/lib/utils";

const cell = (value: unknown) =>
  String(value ?? "Sin muestra").replace(/[|\r\n]/g, " ");
export function reportMarkdown(report: ExplorerReport) {
  const lines = [
    `# SportBot · ${report.metric_label}`,
    "",
    `${report.competition.name} · temporada ${report.season}`,
    `Modo: ${report.demo ? "DEMO FICTICIO" : "datos reales almacenados"}`,
    `Versión del informe: ${report.version}`,
    `Generado: ${report.generated_at}`,
    `Corte de observación: ${report.as_of}`,
    `Muestra: ${sampleLabels[report.filters.sample]}`,
    report.threshold_rule,
    "",
    "Frecuencia histórica descriptiva; no es una probabilidad futura ni una cuota del modelo.",
    "",
  ];
  for (const s of [report.primary, report.comparison]) {
    if (!s) continue;
    lines.push(
      `## ${s.team.name} · ${venueLabels[s.venue]}`,
      "",
      `Resultados válidos: ${s.n} de ${s.selected_games} seleccionados; ${s.excluded_games} excluidos.`,
      `Media: ${s.mean ?? "Sin muestra"}; mediana: ${s.median ?? "Sin muestra"}; mínimo: ${s.minimum ?? "Sin muestra"}; máximo: ${s.maximum ?? "Sin muestra"}.`,
      `Por encima: ${s.above_count}; por debajo: ${s.below_count}.`,
      "",
      "| Fecha | Rival | Localía | GF | GC | Valor | Fuente | Observación |",
      "|---|---|---|---|---|---|---|---|",
    );
    for (const p of s.points)
      lines.push(
        `| ${[formatEventDate(p), p.opponent.name, venueLabels[p.venue], p.goals_for, p.goals_against, p.value, p.source.name, p.source.updated_at].map(cell).join(" | ")} |`,
      );
    for (const e of s.excluded)
      lines.push(
        `Excluido: ${formatEventDate(e)} · ${e.game_id} · ${e.reason}`,
      );
    lines.push("");
  }
  lines.push(
    "## Fuentes",
    ...report.sources.map(
      (s) => `- ${s.name}: ${s.url ?? "Sin enlace"}; observado ${s.updated_at}`,
    ),
    "",
    "## Limitaciones",
    ...report.limitations.map((l) => `- ${l}`),
    "",
  );
  return lines.join("\n");
}
export function downloadReport(report: ExplorerReport, format: "json" | "md") {
  const data =
    format === "json"
      ? JSON.stringify(report, null, 2)
      : reportMarkdown(report);
  const url = URL.createObjectURL(
    new Blob([data], {
      type:
        format === "json"
          ? "application/json;charset=utf-8"
          : "text/markdown;charset=utf-8",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `sportbot-${report.season}-${report.primary.team.id}-${report.filters.sample}.${format}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
