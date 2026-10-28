"use client";
import Link from "next/link";
import { useState } from "react";
import { useApi } from "@/hooks/use-api";
import {
  competitionAnalysisSchema,
  type CompetitionAnalysis as Analysis,
  type Venue,
} from "@/types/analysis";
import { gamePageSchema } from "@/types/domain";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { GameCard } from "@/components/game-card";
import {
  DemoNotice,
  EmptyState,
  ErrorState,
  Loading,
} from "@/components/states";
import { formatDate, formatEventDate } from "@/lib/utils";
import { TeamComparison, VenueSelect } from "./team-comparison";

function Calendar({ data }: { data: Analysis }) {
  const [period, setPeriod] = useState(
    data.counts.scheduled_future ? "upcoming" : "finished",
  );
  const [team, setTeam] = useState("");
  const [page, setPage] = useState(1);
  const games = useApi(
    `/competitions/${data.competition.id}/games?season=${data.season}&period=${period}&page=${page}&page_size=20${team ? `&team=${team}` : ""}`,
    gamePageSchema,
  );
  return (
    <Card className="overflow-hidden" data-testid="competition-calendar">
      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 className="font-semibold">Calendario e historial</h2>
          <p className="mt-1 text-xs text-slate-400">
            {games.data?.total ?? "—"} encuentros en este filtro · fechas
            verificadas según su precisión
          </p>
        </div>
        <div className="flex max-w-full flex-wrap gap-2">
          <select
            className="native-select"
            aria-label="Periodo del calendario"
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value);
              setPage(1);
            }}
          >
            <option value="upcoming">Próximos</option>
            <option value="finished">Finalizados</option>
            <option value="all">Todos los estados</option>
          </select>
          <select
            className="native-select"
            aria-label="Equipo del calendario"
            value={team}
            onChange={(e) => {
              setTeam(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Todos los equipos</option>
            {data.teams.map((t) => (
              <option value={t.team.id} key={t.team.id}>
                {t.team.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {games.loading ? (
        <Loading />
      ) : games.error ? (
        <ErrorState message={games.error} retry={games.reload} />
      ) : games.data?.items.length ? (
        games.data.items.map((g) => (
          <div key={g.id}>
            <p className="px-5 pt-3 text-xs text-slate-400">
              {formatEventDate(g)}
              {g.time_precision === "date"
                ? " · Hora sin verificar"
                : " · America/Guayaquil"}
            </p>
            <GameCard game={g} />
          </div>
        ))
      ) : (
        <EmptyState
          title="Sin encuentros para este filtro"
          message="Prueba otro equipo o periodo. El historial no equivale a un calendario actualizado."
        />
      )}
      <div className="flex items-center justify-between gap-3 border-t border-slate-800 p-4">
        <p className="text-xs text-slate-400">
          Página {page} · {games.data?.total ?? "—"} registros
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={page === 1 || games.loading}
            onClick={() => setPage((p) => p - 1)}
          >
            Anterior
          </Button>
          <Button
            variant="outline"
            disabled={games.loading || page * 20 >= (games.data?.total ?? 0)}
            onClick={() => setPage((p) => p + 1)}
          >
            Siguiente
          </Button>
        </div>
      </div>
    </Card>
  );
}

function PerformanceTable({ data }: { data: Analysis }) {
  const [venue, setVenue] = useState<Venue>("overall");
  return (
    <Card className="overflow-hidden">
      <div className="section-title px-5 pt-5">
        <div>
          <h2>Rendimiento de la temporada</h2>
          <p>
            Orden alfabético · partidos sincronizados · no es una clasificación
            oficial
          </p>
        </div>
        <VenueSelect
          value={venue}
          onChange={setVenue}
          label="Localía de la tabla"
        />
      </div>
      <div className="overflow-x-auto">
        <table>
          <caption className="sr-only">
            Resultados de 90 minutos por equipo
          </caption>
          <thead>
            <tr>
              {[
                "Equipo",
                "PJ",
                "G",
                "E",
                "P",
                "GF",
                "GC",
                "GF/PJ",
                "GC/PJ",
              ].map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.teams.map((t) => {
              const p = t[venue];
              return (
                <tr key={t.team.id}>
                  <th
                    scope="row"
                    className="min-w-44 bg-transparent text-slate-200"
                  >
                    {t.team.name}
                  </th>
                  {[
                    p.played,
                    p.wins,
                    p.draws,
                    p.losses,
                    p.goals_for,
                    p.goals_against,
                    p.goals_for_per_game?.toFixed(2) ?? "—",
                    p.goals_against_per_game?.toFixed(2) ?? "—",
                  ].map((v, i) => (
                    <td key={i}>{v}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!data.teams.length && <EmptyState title="Sin equipos observados" />}
      <p className="p-5 text-xs leading-5 text-slate-400">
        PJ: partidos; G/E/P: victorias, empates y derrotas; GF/GC: goles a favor
        y en contra. Sin muestra: —.
      </p>
    </Card>
  );
}

function Evidence({ data }: { data: Analysis }) {
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="mb-4 font-semibold">Cobertura y trazabilidad</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          {data.coverage.map((c) => (
            <div className="coverage-line" key={c.kind}>
              <span>{c.label}</span>
              <strong>
                {c.provider_support === null
                  ? "Sin confirmar"
                  : c.provider_support
                    ? "Admitido por la fuente"
                    : "No incluido"}
                <small className="mt-1 block text-slate-400">
                  {c.synced_games} encuentros consultados ·{" "}
                  {c.games_with_records} con registros
                </small>
              </strong>
            </div>
          ))}
          <p className="mt-4 text-xs leading-5 text-slate-400">
            {data.counts.missing_regulation} finalizados sin marcador de 90
            minutos · {data.counts.scheduled_past} programados con fecha pasada.
          </p>
        </div>
        <div className="space-y-3 text-xs leading-5 text-slate-400">
          <p>
            Última observación:{" "}
            {data.latest_observed_at
              ? formatDate(data.latest_observed_at)
              : "Sin observaciones"}
            . Generado: {formatDate(data.generated_at)}.
          </p>
          {data.sources.map((s) => (
            <div key={s.id}>
              <strong className="text-slate-200">{s.name}</strong>
              {s.url && (
                <a
                  className="mt-1 block text-blue-400"
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Consultar fuente fijada ↗
                </a>
              )}
            </div>
          ))}
          <p>
            El historial se incorporó cuando indica la observación; esa fecha no
            acredita disponibilidad antes de los partidos.
          </p>
        </div>
      </div>
      <details className="mt-5 rounded-lg border border-slate-800 p-4 text-xs leading-6 text-slate-400">
        <summary className="cursor-pointer text-slate-200">
          Método y limitaciones
        </summary>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          {data.limitations.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </details>
    </Card>
  );
}

export function CompetitionAnalysis({ id }: { id: string }) {
  const [season, setSeason] = useState("");
  const [window, setWindow] = useState(5);
  const report = useApi(
    `/competitions/${id}/analysis?window=${window}${season ? `&season=${season}` : ""}`,
    competitionAnalysisSchema,
  );
  if (report.loading) return <Loading />;
  if (report.error || !report.data)
    return (
      <ErrorState
        message={report.error || "Sin competición disponible"}
        retry={report.reload}
      />
    );
  const d = report.data;
  const historical = !!d.competition.coverage.dataset;
  return (
    <>
      <Link
        href="/competiciones"
        className="mb-5 inline-block text-sm text-blue-400"
      >
        ← Competiciones
      </Link>
      <div className="page-heading">
        <div>
          <div className="section-eyebrow mb-2 text-blue-400">
            CENTRO DE ANÁLISIS DEPORTIVO · {d.competition.country}
          </div>
          <h1>{d.competition.name}</h1>
          <p>Equipos, resultados, localía y evidencia disponible.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            className="native-select"
            aria-label="Temporada de análisis"
            value={d.season}
            onChange={(e) => setSeason(e.target.value)}
          >
            {d.available_seasons.map((s) => (
              <option key={s} value={s}>
                Temporada {s}
              </option>
            ))}
          </select>
          <select
            className="native-select"
            aria-label="Ventana de forma reciente"
            value={window}
            onChange={(e) => setWindow(Number(e.target.value))}
          >
            {[5, 10, 20].map((n) => (
              <option key={n} value={n}>
                Forma: últimos {n}
              </option>
            ))}
          </select>
        </div>
      </div>
      {d.demo && <DemoNotice />}
      <div
        className="mb-5 rounded-xl border border-blue-500/25 bg-blue-500/5 p-5 text-sm leading-6 text-slate-300"
        role="status"
      >
        <strong className="block text-blue-300">
          {historical
            ? "Historial real · OpenFootball CC0"
            : d.demo
              ? "Demostración explícita"
              : "Datos almacenados"}
        </strong>
        {d.message}
        {historical && (
          <p className="mt-2 text-xs">
            Temporada {d.season}/{String(d.season + 1).slice(-2)}. Solo fechas:
            hora de inicio sin verificar. No incluye lesiones, alineaciones ni
            estadísticas detalladas.
          </p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 mb-6">
        {[
          ["Equipos observados", d.counts.teams],
          ["Resultados utilizables", d.counts.usable_results],
          ["Goles por partido", d.goals_per_game?.toFixed(2) ?? "Sin muestra"],
          ["Próximos almacenados", d.counts.scheduled_future],
        ].map(([label, value]) => (
          <Card className="p-5" key={label}>
            <p className="text-xs text-slate-400">{label}</p>
            <strong className="mt-3 block text-2xl font-semibold">
              {value}
            </strong>
          </Card>
        ))}
      </div>
      <div className="space-y-6">
        <TeamComparison teams={d.teams} key={`${id}-${d.season}`} />
        <PerformanceTable data={d} />
        <Calendar data={d} key={`calendar-${id}-${d.season}`} />
        <Evidence data={d} />
      </div>
    </>
  );
}
