import { downloadText } from "@/lib/download";
import { formatEventDate } from "@/lib/utils";
import type { MatchupReport } from "@/types/matchup";

const cell = (value: unknown) =>
  String(value ?? "Sin muestra").replace(/[|\r\n]/g, " ");
export function matchupMarkdown(report: MatchupReport) {
  const lines = [
    `# SportBot · ${cell(report.home.team.name)} vs ${cell(report.away.team.name)}`,
    "",
    `Método: ${report.version}`,
    `Corte de observación: ${report.as_of}`,
    `Modo: ${report.demo ? "DEMO FICTICIO" : "datos reales almacenados"}`,
    "",
    "Análisis descriptivo de 90 minutos. Frecuencias históricas, no probabilidades futuras. La selección de equipos no confirma un partido programado.",
    "",
    "## Lectura del historial",
    "",
    ...report.summary.map(
      (s) =>
        `- ${cell(s.text)}${s.game_ids.length ? ` (Partidos: ${s.game_ids.join(", ")})` : ""}`,
    ),
  ];
  for (const team of [report.home, report.away]) {
    lines.push("", `## ${cell(team.team.name)} · últimos cinco`, "");
    for (const [label, p] of [
      ["Historial completo", team.overall],
      [
        team.team.id === report.home.team.id ? "En casa" : "Fuera de casa",
        team.at_venue,
      ],
    ] as const) {
      lines.push(
        `${label}: ${p.played} resultados válidos; G/E/P ${p.wins}/${p.draws}/${p.losses}; GF/GC ${p.goals_for}/${p.goals_against}.`,
      );
    }
    lines.push(
      `Competiciones: ${team.competitions.map((c) => `${cell(c.name)} ${c.season}`).join("; ")}.`,
    );
    lines.push(
      `Último resultado utilizable: ${team.latest_result ? formatEventDate(team.latest_result) : "Sin muestra"}; última observación: ${team.latest_observed_at}.`,
    );
  }
  for (const [label, sample] of [
    [report.home.team.name, report.home.recent],
    [report.away.team.name, report.away.recent],
    [`Duelos directos desde ${report.home.team.name}`, report.head_to_head],
  ] as const) {
    lines.push(
      "",
      `## Muestra · ${cell(label)}`,
      "",
      `${sample.performance.played} resultados válidos de ${sample.selected_games} seleccionados.`,
      "",
      "| Indicador | Casos | Partidos que cumplen | Partidos que no cumplen |",
      "|---|---|---|---|",
    );
    for (const t of sample.trends)
      lines.push(
        `| ${[t.label, t.n ? `${t.count} de ${t.n}` : "Sin muestra", t.matching_game_ids.join(", "), t.other_game_ids.join(", ")].map(cell).join(" | ")} |`,
      );
    lines.push(
      "",
      "| Fecha | Partido | Goles de 90 minutos | ID | Fuente | Observado |",
      "|---|---|---|---|---|---|",
    );
    for (const g of sample.games)
      lines.push(
        `| ${[formatEventDate(g), `${g.home.name} vs ${g.away.name}`, `${g.regulation_home ?? "Sin dato"} : ${g.regulation_away ?? "Sin dato"}`, g.id, g.source.name, g.source.updated_at].map(cell).join(" | ")} |`,
      );
    for (const e of sample.excluded)
      lines.push(`Excluido ${e.game_id}: ${cell(e.reason)}.`);
  }
  lines.push("", "## Calendario almacenado", "");
  for (const [label, games] of [
    ["Entre ambos equipos", report.scheduled_meetings],
    [report.home.team.name, report.home.upcoming],
    [report.away.team.name, report.away.upcoming],
  ] as const) {
    lines.push(
      `${cell(label)}: ${games.length ? games.map((g) => `${cell(g.home.name)} vs ${cell(g.away.name)}, ${formatEventDate(g)}, ID ${g.id}, observado ${g.source.updated_at}`).join("; ") : "Sin encuentros programados almacenados"}.`,
    );
  }
  lines.push(
    "",
    "## Cobertura histórica",
    "",
    ...report.coverage.map(
      (c) =>
        `- ${c.label}: ${report.home.team.name} ${c.home_games_with_records}; ${report.away.team.name} ${c.away_games_with_records}; observado ${c.latest_observed_at ?? "Sin registros"}.`,
    ),
    "",
    "## Fuentes",
    "",
    ...report.sources.map(
      (s) =>
        `- ${cell(s.name)}: ${s.url ?? "Sin enlace"}; observado ${s.updated_at}.`,
    ),
    "",
    "## Limitaciones",
    "",
    ...report.limitations.map((l) => `- ${cell(l)}`),
    "",
  );
  return lines.join("\n");
}
export function downloadMatchup(report: MatchupReport, format: "json" | "md") {
  downloadText(
    format === "json"
      ? JSON.stringify(report, null, 2)
      : matchupMarkdown(report),
    `sportbot-enfrentamiento-${report.home.team.id}-${report.away.team.id}-${report.as_of.replace(/[:.]/g, "-")}.${format}`,
    format === "json"
      ? "application/json;charset=utf-8"
      : "text/markdown;charset=utf-8",
  );
}
