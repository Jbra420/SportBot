"use client";
import Link from "next/link";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { TeamBadge } from "@/components/game-card";
import { FormStrip } from "@/components/form-strip";
import { FormAura } from "@/components/prisma/form-aura";
import { Meridians } from "@/components/prisma/meridians";
import { formatDate, formatEventDate } from "@/lib/utils";
import type { Game } from "@/types/domain";
import type {
  MatchupReport,
  MatchupSample,
  MatchupTeam,
} from "@/types/matchup";
import {
  MatchupSummary,
  MatchupComparison,
  MatchupTrends,
} from "./matchup-insights";
import { Button } from "@/components/ui/button";
import { downloadMatchup } from "./export-matchup";
import {
  CitedGames,
  MatchupReadingCard,
  useCitedGames,
} from "./matchup-reading";

function MatchList({ sample }: { sample: MatchupSample }) {
  const cited = useCitedGames();
  return (
    <div className="space-y-2">
      {sample.games.map((game) => {
        const result = sample.performance.form.find(
          (r) => r.game_id === game.id,
        );
        const missing = sample.excluded.find((r) => r.game_id === game.id);
        return (
          <Link
            key={game.id}
            href={`/partidos/${game.id}`}
            data-game-id={game.id}
            data-cited={cited.has(game.id) || undefined}
            className="matchup-game block rounded-xl border border-border bg-surface p-4 text-sm hover:border-primary/50"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0">
                {game.home.name} — {game.away.name}
              </span>
              <strong className="shrink-0 tabular-nums">
                {game.regulation_home ?? "—"} : {game.regulation_away ?? "—"}
              </strong>
            </div>
            <p className="mt-2 text-xs text-muted">
              {formatEventDate(game)} · {game.competition.name} · temporada{" "}
              {game.competition.season}
            </p>
            <p className="mt-2 text-xs text-muted">
              {result ? (
                <>
                  <span className={`result-tag ${result.result}`}>
                    {result.result === "win"
                      ? "Victoria"
                      : result.result === "draw"
                        ? "Empate"
                        : "Derrota"}
                  </span>{" "}
                  · {result.venue === "home" ? "en casa" : "fuera de casa"}
                </>
              ) : (
                missing?.reason
              )}
            </p>
            <p className="mt-2 text-[11px] text-muted">
              {game.source.name} · observado{" "}
              {formatDate(game.source.updated_at)}
            </p>
          </Link>
        );
      })}
    </div>
  );
}

function RecentTeam({
  data,
  side,
}: {
  data: MatchupTeam;
  side: "home" | "away";
}) {
  const recent = data.recent,
    p = recent.performance;
  return (
    <Card className="min-w-0 space-y-4 p-5" data-testid={`matchup-${side}`}>
      <div className="flex items-center gap-3">
        <TeamBadge team={data.team} size="sm" />
        <div>
          <h2 className="font-semibold">Últimos 5 · {data.team.name}</h2>
          <p className="mt-1 text-xs text-muted">
            Todas las competiciones y localías almacenadas
          </p>
        </div>
      </div>
      <FormStrip form={p.form} />
      <div className="grid grid-cols-2 gap-3 rounded-lg bg-surface-muted p-4 text-sm">
        {[
          ["Resultados válidos", `${p.played} de ${recent.selected_games}`],
          ["G / E / P", `${p.wins} / ${p.draws} / ${p.losses}`],
          ["Goles a favor / recibidos", `${p.goals_for} / ${p.goals_against}`],
          [
            "GF / GC por partido",
            `${p.goals_for_per_game?.toFixed(2) ?? "—"} / ${p.goals_against_per_game?.toFixed(2) ?? "—"}`,
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <p className="text-xs text-muted">{label}</p>
            <strong className="mt-1 block">{value}</strong>
          </div>
        ))}
      </div>
      {recent.selected_games < 5 && (
        <p className="text-sm text-warning">
          Solo hay {recent.selected_games} encuentros finalizados observados de
          los 5 solicitados.
        </p>
      )}
      {recent.excluded.length > 0 && (
        <p className="text-sm text-warning">
          {recent.excluded.length} encuentros sin resultado utilizable. No se
          rellenan con ceros ni con partidos anteriores.
        </p>
      )}
      {recent.games.length ? (
        <MatchList sample={recent} />
      ) : (
        <p className="text-sm text-muted">
          Sin resultados anteriores disponibles.
        </p>
      )}
      <details className="rounded-lg border border-border p-3 text-xs">
        <summary className="cursor-pointer">
          Historial completo y localía elegida
        </summary>
        <div className="mt-3 overflow-x-auto">
          <table>
            <caption className="sr-only">
              Resumen de todo el historial y{" "}
              {side === "home" ? "partidos en casa" : "partidos fuera de casa"}
            </caption>
            <thead>
              <tr>
                <th>Alcance</th>
                <th>PJ</th>
                <th>G/E/P</th>
                <th>GF/GC</th>
              </tr>
            </thead>
            <tbody>
              {[
                { label: "Historial completo", value: data.overall },
                {
                  label: side === "home" ? "En casa" : "Fuera de casa",
                  value: data.at_venue,
                },
              ].map(({ label, value }) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td>{value.played}</td>
                  <td>
                    {value.wins}/{value.draws}/{value.losses}
                  </td>
                  <td>
                    {value.goals_for}/{value.goals_against}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 leading-6 text-muted">
          Competiciones y temporadas:{" "}
          {data.competitions.map((c) => `${c.name} ${c.season}`).join(" · ")}.
          Las muestras de distintos torneos pueden tener contextos diferentes.
        </p>
      </details>
    </Card>
  );
}

function ScheduledList({ games }: { games: Game[] }) {
  return (
    <ul className="space-y-2 text-sm">
      {games.map((g) => (
        <li key={g.id}>
          <Link className="text-primary" href={`/partidos/${g.id}`}>
            {g.home.name} — {g.away.name} · {formatEventDate(g)}
          </Link>
          <p className="mt-1 text-xs text-muted">
            {g.competition.name} ·{" "}
            {g.time_precision === "date"
              ? "hora sin verificar"
              : "hora según fuente"}{" "}
            · observado {formatDate(g.source.updated_at)}
          </p>
        </li>
      ))}
    </ul>
  );
}

function MatchupHero({ report }: { report: MatchupReport }) {
  const h = report.head_to_head.performance;
  const sides = [
    { data: report.home, role: "LOCAL ELEGIDO", reverse: false },
    { data: report.away, role: "VISITANTE ELEGIDO", reverse: true },
  ] as const;
  const side = (s: (typeof sides)[number]) => {
    const p = s.data.recent.performance;
    return (
      <div className="matchup-side" key={s.role}>
        <FormAura
          team={s.data.team}
          form={p.form}
          reverse={s.reverse}
          size={210}
        />
        <p>{s.role}</p>
        <h3>{s.data.team.name}</h3>
        <p>
          GF {p.goals_for} · GC {p.goals_against} · {p.wins}G {p.draws}E{" "}
          {p.losses}P
        </p>
      </div>
    );
  };
  return (
    <section
      className="matchup-hero"
      aria-label="Forma y duelos directos de un vistazo"
      data-testid="matchup-hero"
    >
      {side(sides[0])}
      <div className="matchup-center">
        <Meridians
          games={report.head_to_head.games}
          homeId={report.home.team.id}
        />
        {h.played > 0 ? (
          <>
            <div className="h2h-counts">
              <div>
                <strong style={{ color: "var(--win)" }}>{h.wins}</strong>
                <span>{report.home.team.short_name}</span>
              </div>
              <div>
                <strong style={{ color: "var(--draw-ink)", fontWeight: 300 }}>
                  {h.draws}
                </strong>
                <span>EMPATES</span>
              </div>
              <div>
                <strong style={{ color: "#ff7fe3" }}>{h.losses}</strong>
                <span>{report.away.team.short_name}</span>
              </div>
            </div>
            <p className="h2h-caption">
              {h.played} DUELOS DIRECTOS · {h.goals_for}–{h.goals_against} EN
              GOLES
            </p>
          </>
        ) : (
          <p className="h2h-caption">SIN DUELOS DIRECTOS ALMACENADOS</p>
        )}
      </div>
      {side(sides[1])}
    </section>
  );
}

export function MatchupAnalysisReport({ report }: { report: MatchupReport }) {
  const [exportError, setExportError] = useState<string | null>(null);
  const [cited, setCited] = useState<ReadonlySet<string>>(new Set());
  const h2h = report.head_to_head,
    p = h2h.performance;
  const refreshed = report.sources.some((s) => s.name === "football-data.org");
  return (
    <CitedGames.Provider value={cited}>
      <div
        className="min-w-0 space-y-5"
        data-testid="matchup-report"
        aria-live="polite"
      >
        <Card className="space-y-3 border-primary/20 bg-primary/5 p-5">
          <h2 className="text-lg font-semibold">
            {report.home.team.name} vs {report.away.team.name}
          </h2>
          <p className="text-sm leading-6 text-ink">
            Análisis descriptivo de datos almacenados ·{" "}
            {report.demo ? "DEMO FICTICIO" : "Datos reales"} · corte{" "}
            {formatDate(report.as_of)}.
          </p>
          <p className="text-sm leading-6 text-warning">
            {refreshed
              ? "Incluye partidos de football-data.org actualizados bajo demanda."
              : "No se han actualizado proveedores externos."}{" "}
            Último resultado utilizable: {report.home.team.name},{" "}
            {report.home.latest_result
              ? formatEventDate(report.home.latest_result)
              : "sin muestra"}
            ; {report.away.team.name},{" "}
            {report.away.latest_result
              ? formatEventDate(report.away.latest_result)
              : "sin muestra"}
            .
          </p>
          <p className="text-xs leading-6 text-muted">
            Local y visitante son las posiciones elegidas para comparar. La
            selección no confirma un partido programado. Estos resultados no
            estiman probabilidades futuras.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            {(["md", "json"] as const).map((format) => (
              <Button
                key={format}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  try {
                    downloadMatchup(report, format);
                    setExportError(null);
                  } catch {
                    setExportError(
                      "No se pudo descargar el informe. Intenta de nuevo en este navegador.",
                    );
                  }
                }}
              >
                {format === "md" ? "Exportar informe" : "Exportar JSON"}
              </Button>
            ))}
          </div>
          <p className="text-xs text-muted">
            La exportación conserva este corte y sus fuentes; no actualiza los
            datos.
          </p>
          {exportError && (
            <p role="alert" className="text-xs text-warning">
              {exportError}
            </p>
          )}
        </Card>
        <MatchupHero report={report} />
        {!report.demo && (
          <MatchupReadingCard
            key={`${report.home.team.id}:${report.away.team.id}:${report.as_of}`}
            homeId={report.home.team.id}
            awayId={report.away.team.id}
            cited={cited}
            onCite={(ids) => setCited(new Set(ids))}
          />
        )}
        <nav
          aria-label="Secciones del informe"
          className="flex flex-wrap gap-3 text-xs text-primary"
        >
          <a
            href="#lectura"
            className="rounded-lg border border-border bg-surface px-4 py-3"
          >
            Resumen
          </a>
          <a
            href="#comparacion"
            className="rounded-lg border border-border bg-surface px-4 py-3"
          >
            Comparación
          </a>
          <a
            href="#tendencias"
            className="rounded-lg border border-border bg-surface px-4 py-3"
          >
            Tendencias
          </a>
          <a
            href="#historial-equipos"
            className="rounded-lg border border-border bg-surface px-4 py-3"
          >
            Partidos y fuentes
          </a>
        </nav>
        <MatchupSummary report={report} />
        <MatchupComparison key={report.as_of} report={report} />
        <MatchupTrends report={report} />
        <div
          className="grid min-w-0 scroll-mt-44 gap-5 xl:grid-cols-2"
          id="historial-equipos"
        >
          <RecentTeam data={report.home} side="home" />
          <RecentTeam data={report.away} side="away" />
        </div>
        <Card className="space-y-4 p-5" data-testid="matchup-head-to-head">
          <h2 className="font-semibold">Enfrentamientos directos</h2>
          <p className="text-sm leading-6 text-muted">
            Ambas localías y todas las temporadas almacenadas. Resumen desde{" "}
            {report.home.team.name}.
          </p>
          {h2h.selected_games ? (
            <>
              <p className="text-sm">
                {p.played} resultados válidos de {h2h.selected_games} encuentros
                · {p.wins} victorias de {report.home.team.name} · {p.draws}{" "}
                empates · {p.losses} victorias de {report.away.team.name}.
              </p>
              {h2h.excluded.length > 0 && (
                <p className="text-sm text-warning">
                  {h2h.excluded.length} resultados excluidos por falta de
                  marcador reglamentario o finalización verificada.
                </p>
              )}
              <MatchList sample={h2h} />
            </>
          ) : (
            <p className="text-sm text-ink">
              No hay enfrentamientos directos finalizados almacenados entre
              estos equipos.
            </p>
          )}
        </Card>
        <Card className="space-y-4 p-5">
          <h2 className="font-semibold">
            Encuentros programados y datos adicionales
          </h2>
          {report.scheduled_meetings.length ? (
            <ScheduledList games={report.scheduled_meetings} />
          ) : (
            <p className="text-sm text-muted">
              No hay un próximo encuentro entre estos equipos confirmado en los
              datos almacenados.
            </p>
          )}
          <div className="overflow-x-auto">
            <table>
              <caption className="mb-3 text-left text-xs text-muted">
                Encuentros con registros históricos adicionales. Consulta sus
                fichas para ver el detalle; no describen el estado actual de los
                jugadores.
              </caption>
              <thead>
                <tr>
                  <th>Datos</th>
                  <th>{report.home.team.name}</th>
                  <th>{report.away.team.name}</th>
                </tr>
              </thead>
              <tbody>
                {report.coverage.map((c) => (
                  <tr key={c.kind}>
                    <th scope="row">{c.label}</th>
                    <td>{c.home_games_with_records || "Sin registros"}</td>
                    <td>{c.away_games_with_records || "Sin registros"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">
            Sin registros de lesiones no significa que no haya bajas. No se
            inventan alineaciones ni estadísticas ausentes.
          </p>
          <details className="text-sm">
            <summary className="cursor-pointer">
              Próximos encuentros almacenados de cada equipo
            </summary>
            <div className="mt-4 grid gap-5 lg:grid-cols-2">
              {[report.home, report.away].map((t) => (
                <div key={t.team.id}>
                  <h3 className="mb-3 font-medium">{t.team.name} · hasta 5</h3>
                  {t.upcoming.length ? (
                    <ScheduledList games={t.upcoming} />
                  ) : (
                    <p className="text-xs text-muted">
                      Sin próximos encuentros almacenados.
                    </p>
                  )}
                </div>
              ))}
            </div>
          </details>
        </Card>
        <Card className="space-y-4 p-5 text-xs leading-6 text-muted">
          <h2 className="font-semibold text-ink">
            Fuentes y límites del análisis
          </h2>
          {report.sources.map((source) => (
            <p key={`${source.name}:${source.url}`}>
              {source.url ? (
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary"
                >
                  {source.name}
                </a>
              ) : (
                source.name
              )}{" "}
              · observado {formatDate(source.updated_at)}
            </p>
          ))}
          <ul className="list-disc space-y-2 pl-5">
            {report.limitations.map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
          <p>
            Método descriptivo {report.version}. No publica ni modifica
            pronósticos anteriores.
          </p>
        </Card>
      </div>
    </CitedGames.Provider>
  );
}
