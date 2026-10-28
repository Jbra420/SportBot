"use client";
import Link from "next/link";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { TeamBadge } from "@/components/game-card";
import { formatEventDate } from "@/lib/utils";
import type { TeamPerformance, Venue } from "@/types/analysis";

export function VenueSelect({
  value,
  onChange,
  label,
}: {
  value: Venue;
  onChange: (v: Venue) => void;
  label: string;
}) {
  return (
    <select
      className="native-select"
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value as Venue)}
    >
      <option value="overall">Todas las localías</option>
      <option value="home">En casa</option>
      <option value="away">Fuera de casa</option>
    </select>
  );
}

function TeamColumn({
  teams,
  index,
  fixed,
  selection,
  onSelectionChange,
}: {
  teams: TeamPerformance[];
  index: number;
  fixed: boolean;
  selection?: { id: string; venue: Venue };
  onSelectionChange?: (value: { id: string; venue: Venue }) => void;
}) {
  const [localId, setId] = useState("");
  const [localVenue, setVenue] = useState<Venue>("overall");
  const venue = selection?.venue ?? localVenue;
  const row =
    teams.find((t) => t.team.id === (selection?.id ?? localId)) ?? teams[index];
  if (!row)
    return (
      <p className="text-sm text-slate-400">
        Sin equipo disponible para comparar.
      </p>
    );
  const p = row[venue];
  return (
    <div className="min-w-0 space-y-4" data-testid={`team-comparison-${index}`}>
      <div className="flex items-center gap-3">
        <TeamBadge team={row.team} size="sm" />
        {fixed ? (
          <h3 className="font-semibold">{row.team.name}</h3>
        ) : (
          <select
            className="native-select min-w-0 w-full"
            aria-label={`Equipo a comparar ${index + 1}`}
            value={row.team.id}
            onChange={(e) =>
              onSelectionChange
                ? onSelectionChange({ id: e.target.value, venue })
                : setId(e.target.value)
            }
          >
            {teams.map((t) => (
              <option key={t.team.id} value={t.team.id}>
                {t.team.name}
              </option>
            ))}
          </select>
        )}
      </div>
      <VenueSelect
        value={venue}
        onChange={(value) =>
          onSelectionChange
            ? onSelectionChange({ id: row.team.id, venue: value })
            : setVenue(value)
        }
        label={`Localía del equipo ${index + 1}`}
      />
      <dl className="grid grid-cols-2 gap-3 rounded-lg bg-slate-950/40 p-4 text-sm">
        {[
          ["Partidos", p.played],
          ["G / E / P", `${p.wins} / ${p.draws} / ${p.losses}`],
          ["Goles a favor", p.goals_for],
          ["Goles en contra", p.goals_against],
          ["GF por partido", p.goals_for_per_game?.toFixed(2) ?? "Sin muestra"],
          [
            "GC por partido",
            p.goals_against_per_game?.toFixed(2) ?? "Sin muestra",
          ],
          ["Porterías a cero", p.clean_sheets],
          ["Partidos con gol", p.scored_games],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="mb-1 text-xs text-slate-400">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-slate-400">
        Forma reciente · más reciente primero · G / E / P
      </p>
      {p.form.length ? (
        <div className="space-y-2">
          {p.form.map((g) => (
            <Link
              href={`/partidos/${g.game_id}`}
              key={g.game_id}
              className="flex items-center gap-2 rounded-lg bg-slate-950/30 p-2 text-xs hover:bg-blue-500/10"
            >
              <span
                className={`form-result ${g.result === "win" ? "G" : g.result === "draw" ? "E" : "P"}`}
                aria-label={
                  g.result === "win"
                    ? "Victoria"
                    : g.result === "draw"
                      ? "Empate"
                      : "Derrota"
                }
              >
                {g.result === "win" ? "G" : g.result === "draw" ? "E" : "P"}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-slate-400">
                  {formatEventDate(g)} · {g.venue === "home" ? "Casa" : "Fuera"}
                </span>
                {g.opponent}
              </span>
              <strong className="shrink-0">
                {g.goals_for}–{g.goals_against}
              </strong>
            </Link>
          ))}
        </div>
      ) : (
        <p className="text-sm text-slate-500">
          Sin resultados elegibles para esta localía y corte.
        </p>
      )}
    </div>
  );
}

export function TeamComparison({
  teams,
  fixed = false,
  selections,
  onSelectionChange,
}: {
  teams: TeamPerformance[];
  fixed?: boolean;
  selections?: { id: string; venue: Venue }[];
  onSelectionChange?: (
    index: number,
    value: { id: string; venue: Venue },
  ) => void;
}) {
  return (
    <Card className="p-5 sm:p-6" data-testid="team-comparison">
      <div className="section-title">
        <div>
          <h2>Comparar equipos</h2>
          <p>
            Resultados observados de 90 minutos · promedios de temporada · sin
            ranking predictivo
          </p>
        </div>
      </div>
      <div className="grid gap-8 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <TeamColumn
            key={i}
            teams={teams}
            index={i}
            fixed={fixed}
            selection={selections?.[i]}
            onSelectionChange={
              onSelectionChange
                ? (value) => onSelectionChange(i, value)
                : undefined
            }
          />
        ))}
      </div>
      <p className="mt-5 text-xs leading-5 text-slate-400">
        Cada columna usa su muestra y localía seleccionadas. Los marcadores de
        la forma se leen desde el equipo analizado (GF–GC). Una muestra menor o
        rivales distintos limitan la comparación.
      </p>
    </Card>
  );
}
