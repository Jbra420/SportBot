"use client";
import Link from "next/link";
import { useState } from "react";
import { FileText, Layers, ScanLine } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatEventDate } from "@/lib/utils";
import type { MatchupReport, MatchupSample } from "@/types/matchup";

export function MatchupSummary({ report }: { report: MatchupReport }) {
  return (
    <Card
      className="min-w-0 scroll-mt-44 space-y-4 p-5 sm:p-6"
      id="lectura"
      data-testid="matchup-summary"
    >
      <div className="flex items-center gap-3">
        <FileText
          className="shrink-0 text-primary"
          size={20}
          aria-hidden="true"
        />
        <div>
          <p className="section-eyebrow mb-1">LECTURA DEL HISTORIAL</p>
          <h2 className="text-lg font-semibold">Qué dicen los datos</h2>
        </div>
      </div>
      <p className="text-xs leading-6 text-muted">
        Resumen generado localmente con los resultados almacenados. No es un
        pronóstico.
      </p>
      <div className="grid gap-3 lg:grid-cols-2">
        {report.summary.map((item, index) => (
          <div
            key={index}
            className="min-w-0 rounded-xl border border-border bg-surface-muted p-4"
          >
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-primary">
              {item.kind === "observation"
                ? "Hecho observado"
                : item.kind === "context"
                  ? "Contexto"
                  : "Límite de la lectura"}
            </p>
            <p className="text-sm leading-7">{item.text}</p>
            {item.game_ids.length > 0 && (
              <details className="mt-3 text-xs text-muted">
                <summary className="cursor-pointer">
                  Ver evidencia · {item.game_ids.length} partidos
                </summary>
                <Evidence
                  ids={item.game_ids}
                  games={[
                    ...report.home.recent.games,
                    ...report.away.recent.games,
                    ...report.head_to_head.games,
                  ]}
                />
              </details>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}

function Evidence({
  ids,
  games,
}: {
  ids: string[];
  games: MatchupSample["games"];
}) {
  return (
    <ul className="mt-3 space-y-3">
      {ids.map((id) => {
        const g = games.find((game) => game.id === id);
        return g ? (
          <li key={id}>
            <Link
              className="block leading-6 text-primary underline decoration-primary/30 underline-offset-4"
              href={`/partidos/${id}`}
            >
              {g.home.name} {g.regulation_home} : {g.regulation_away}{" "}
              {g.away.name} · {formatEventDate(g)}
            </Link>
            <span className="leading-6">
              {g.competition.name} · {g.competition.season} · {g.source.name}
            </span>
          </li>
        ) : null;
      })}
    </ul>
  );
}

const scopes = {
  recent: "Últimos 5",
  overall: "Historial completo",
  at_venue: "Local / visitante",
} as const;
export function MatchupComparison({ report }: { report: MatchupReport }) {
  const [scope, setScope] = useState<keyof typeof scopes>("recent");
  const teams = [report.home, report.away];
  const samples = teams.map((t) =>
    scope === "recent" ? t.recent.performance : t[scope],
  );
  return (
    <Card
      className="min-w-0 scroll-mt-44 space-y-5 p-5 sm:p-6"
      id="comparacion"
      data-testid="matchup-comparison"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Layers
            className="shrink-0 text-primary"
            size={20}
            aria-hidden="true"
          />
          <h2 className="text-lg font-semibold">
            Los equipos, frente a frente
          </h2>
        </div>
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Muestra de comparación"
        >
          {Object.entries(scopes).map(([key, label]) => (
            <Button
              key={key}
              size="sm"
              variant={scope === key ? "default" : "outline"}
              aria-pressed={scope === key}
              onClick={() => setScope(key as keyof typeof scopes)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
      <p className="text-xs leading-6 text-muted">
        {scope === "at_venue"
          ? `${report.home.team.name} en casa y ${report.away.team.name} fuera de casa, en todo el historial almacenado.`
          : `${scopes[scope]} de cada equipo, en todas las competiciones y localías almacenadas.`}{" "}
        Las muestras pueden tener rivales y periodos distintos; las barras no
        son probabilidades.
      </p>
      <div className="grid grid-cols-2 gap-3">
        {teams.map((team, i) => (
          <div
            key={team.team.id}
            className="min-w-0 rounded-xl bg-surface-muted p-4"
          >
            <p className="text-xs text-muted">
              {i === 0 ? "Local elegido" : "Visitante elegido"}
            </p>
            <h3 className="mt-1 break-words font-semibold">{team.team.name}</h3>
            <p className="mt-2 text-xs text-muted">
              {samples[i].played} resultados válidos
            </p>
          </div>
        ))}
      </div>
      <div className="space-y-5">
        {(
          [
            ["Goles a favor por partido", "goals_for_per_game"],
            ["Goles recibidos por partido", "goals_against_per_game"],
          ] as const
        ).map(([label, key]) => {
          const scale = Math.max(1, ...samples.map((p) => p[key] ?? 0));
          return (
            <div key={key}>
              <h3 className="mb-3 text-sm font-medium">{label}</h3>
              <div className="grid grid-cols-2 gap-5">
                {samples.map((p, i) => (
                  <div key={teams[i].team.id}>
                    <p
                      className="mb-2 text-sm tabular-nums"
                      aria-label={`${teams[i].team.name} · ${label}`}
                    >
                      {p[key]?.toFixed(2) ?? "Sin muestra"}
                    </p>
                    <div
                      className="h-2 overflow-hidden rounded-full bg-surface-muted"
                      aria-hidden="true"
                    >
                      {p[key] !== null && (
                        <div
                          className={`h-full rounded-full ${i === 0 ? "bg-primary" : "bg-muted/50"}`}
                          style={{ width: `${(p[key] / scale) * 100}%` }}
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-3 border-t border-border pt-4">
        {samples.map((p, i) => (
          <p key={teams[i].team.id} className="text-xs leading-6 text-muted">
            <span className="sr-only">{teams[i].team.name}: </span>
            {p.played
              ? `Victorias: ${p.wins} · Empates: ${p.draws} · Derrotas: ${p.losses}`
              : "Sin resultados utilizables"}
          </p>
        ))}
      </div>
    </Card>
  );
}

export function MatchupTrends({ report }: { report: MatchupReport }) {
  return (
    <Card
      className="min-w-0 scroll-mt-44 space-y-4 p-5 sm:p-6"
      id="tendencias"
      data-testid="matchup-trends"
    >
      <div className="flex items-center gap-3">
        <ScanLine
          className="shrink-0 text-primary"
          size={20}
          aria-hidden="true"
        />
        <h2 className="text-lg font-semibold">Patrones de los últimos cinco</h2>
      </div>
      <p className="text-xs leading-6 text-muted">
        Cuatro indicadores fijos sobre resultados de 90 minutos. Se muestran
        todos, sin clasificarlos como mejores selecciones. Frecuencia histórica
        ≠ probabilidad futura.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        {report.home.recent.trends.map((trend) => (
          <div
            key={trend.key}
            className="min-w-0 rounded-xl border border-border p-4"
          >
            <h3 className="mb-4 text-sm font-semibold">{trend.label}</h3>
            <div className="space-y-5">
              {[report.home, report.away].map((team) => {
                const t = team.recent.trends.find(
                  (item) => item.key === trend.key,
                );
                if (!t) return null;
                const form = team.recent.performance.form;
                return (
                  <div key={team.team.id}>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium">{team.team.name}</span>
                      <strong className="tabular-nums text-primary">
                        {t.n ? `${t.count} de ${t.n} partidos` : "Sin muestra"}
                      </strong>
                    </div>
                    <div
                      className="my-2 h-1.5 overflow-hidden rounded-full bg-surface-muted"
                      aria-hidden="true"
                    >
                      {t.frequency !== null && (
                        <div
                          className="h-full rounded-full bg-primary/60"
                          style={{ width: `${t.frequency * 100}%` }}
                        />
                      )}
                    </div>
                    {form.length > 0 && (
                      <p className="text-[11px] leading-5 text-muted">
                        {formatEventDate(form[form.length - 1])} —{" "}
                        {formatEventDate(form[0])}
                      </p>
                    )}
                    {t.n > 0 && (
                      <details className="mt-2 text-xs text-muted">
                        <summary className="cursor-pointer">
                          Ver partidos de {team.team.name}
                        </summary>
                        <p className="mt-3 font-semibold">
                          Se cumplió · {t.count}
                        </p>
                        {t.matching_game_ids.length ? (
                          <Evidence
                            ids={t.matching_game_ids}
                            games={team.recent.games}
                          />
                        ) : (
                          <p className="mt-2">
                            Ninguno de los resultados válidos.
                          </p>
                        )}
                        <p className="mt-4 font-semibold">
                          No se cumplió · {t.other_game_ids.length}
                        </p>
                        {t.other_game_ids.length ? (
                          <Evidence
                            ids={t.other_game_ids}
                            games={team.recent.games}
                          />
                        ) : (
                          <p className="mt-2">
                            Ninguno de los resultados válidos.
                          </p>
                        )}
                        {team.recent.excluded.length > 0 && (
                          <p className="mt-3 leading-6">
                            {team.recent.excluded.length} encuentros excluidos;
                            consulta el detalle de últimos cinco.
                          </p>
                        )}
                      </details>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
