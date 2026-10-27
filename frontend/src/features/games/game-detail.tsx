"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Clock3, MapPin, ShieldCheck } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import {
  detailSchema,
  formSchema,
  gameSchema,
  predictionSchema,
  type Detail,
  type Game,
  type Team,
} from "@/types/domain";
import { formatDate, percent } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  DemoNotice,
  EmptyState,
  ErrorState,
  Loading,
} from "@/components/states";
import { GameCard, StatusBadge, TeamBadge } from "@/components/game-card";
import { ProbabilityChart } from "@/components/probability-chart";
import { riskSchema } from "@/types/risk";
import { RiskCard } from "@/features/risk/risk-card";

function FormList({ team, games }: { team: Team; games: Game[] }) {
  return (
    <div>
      <h3 className="mb-3 flex items-center gap-2 font-medium">
        <TeamBadge team={team} size="sm" />
        {team.name}
      </h3>
      {games.length ? (
        games.map((g) => {
          const isHome = g.home.id === team.id;
          const scored = isHome ? g.regulation_home : g.regulation_away;
          const conceded = isHome ? g.regulation_away : g.regulation_home;
          const result =
            scored === null || conceded === null
              ? "—"
              : scored > conceded
                ? "G"
                : scored === conceded
                  ? "E"
                  : "P";
          return (
            <div key={g.id} className="form-row">
              <span className={`form-result ${result}`}>{result}</span>
              <span className="text-xs text-slate-500">
                {formatDate(g.starts_at).split(",")[0]}
              </span>
              <span className="flex-1 text-xs text-slate-300">
                {isHome ? g.away.name : g.home.name}
              </span>
              <strong className="text-xs">
                {g.regulation_home ?? "—"} : {g.regulation_away ?? "—"}
              </strong>
            </div>
          );
        })
      ) : (
        <EmptyState
          title="Sin historial"
          message="Sin partidos anteriores sincronizados."
        />
      )}
    </div>
  );
}
function DataBlock({
  title,
  detail,
}: {
  title: string;
  detail: Detail | null;
}) {
  return (
    <Card className="p-5">
      <h2 className="mb-4 font-semibold">{title}</h2>
      {!detail || !detail.available ? (
        <EmptyState
          title="Sin información disponible"
          message={detail?.message || "Esperando datos."}
        />
      ) : (
        <>
          <p className="mb-3 text-xs text-slate-500">
            Registros del proveedor · {formatDate(detail.source.updated_at)}
          </p>
          <div className="space-y-3">
            {detail.items.map((row, i) => (
              <ProviderRow key={i} row={row} />
            ))}
          </div>
        </>
      )}
    </Card>
  );
}
function ProviderRow({ row }: { row: Record<string, unknown> }) {
  const format = (value: unknown): React.ReactNode => {
    if (value === null || value === undefined)
      return <span className="text-slate-500">No disponible</span>;
    if (Array.isArray(value))
      return (
        <div className="space-y-1">
          {value.map((v, i) => (
            <div key={i}>{format(v)}</div>
          ))}
        </div>
      );
    if (typeof value === "object")
      return (
        <dl className="space-y-1">
          {Object.entries(value)
            .filter(([k]) => !["logo", "photo", "colors", "id"].includes(k))
            .map(([k, v]) => (
              <div key={k} className="flex flex-wrap justify-between gap-2">
                <dt className="text-slate-500">{k}</dt>
                <dd>{format(v)}</dd>
              </div>
            ))}
        </dl>
      );
    return String(value);
  };
  return (
    <div className="rounded-lg bg-slate-950/40 p-3 text-xs">{format(row)}</div>
  );
}
export function GameDetail({ id }: { id: string }) {
  const [limit, setLimit] = useState(5);
  const [market, setMarket] = useState("home");
  const risk = useApi(`/games/${id}/risk?market=${market}`, riskSchema);
  const game = useApi(`/games/${id}`, gameSchema);
  const form = useApi(`/games/${id}/form?limit=${limit}`, formSchema);
  const prediction = useApi(`/games/${id}/predictions`, predictionSchema);
  const statistics = useApi(`/games/${id}/statistics`, detailSchema);
  const injuries = useApi(`/games/${id}/injuries`, detailSchema);
  const lineups = useApi(`/games/${id}/lineups`, detailSchema);
  if (game.loading) return <Loading />;
  if (game.error || !game.data)
    return (
      <ErrorState
        message={game.error || "Partido no encontrado"}
        retry={game.reload}
      />
    );
  const g = game.data;
  const p = prediction.data;
  return (
    <>
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400"
      >
        <ArrowLeft size={15} />
        Volver al dashboard
      </Link>
      {g.source.demo && <DemoNotice />}
      <Card className="match-hero">
        <p className="section-eyebrow text-blue-400">
          {g.competition.name} · {g.competition.country}
        </p>
        <div className="match-hero-teams">
          <div>
            <TeamBadge team={g.home} size="lg" />
            <h1>{g.home.name}</h1>
            <span>LOCAL</span>
          </div>
          <div className="match-hero-score">
            <StatusBadge game={g} />
            <strong>
              {g.home_score !== null
                ? `${g.home_score} : ${g.away_score}`
                : "VS"}
            </strong>
            <span>{formatDate(g.starts_at)}</span>
          </div>
          <div>
            <TeamBadge team={g.away} size="lg" />
            <h2>{g.away.name}</h2>
            <span>VISITANTE</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-slate-400">
          <span className="flex items-center gap-1">
            <MapPin size={13} />
            {g.venue || "Sede no disponible"}
          </span>
          <span className="flex items-center gap-1">
            <Clock3 size={13} />
            UTC−5 · America/Guayaquil
          </span>
        </div>
        {g.home_score !== null && (
          <p className="mt-4 text-xs text-slate-400">
            Marcador del proveedor mostrado arriba. A 90 minutos:{" "}
            {g.regulation_home ?? "sin dato"} —{" "}
            {g.regulation_away ?? "sin dato"}. Prórroga y penaltis no se usan en
            el modelo.
          </p>
        )}
      </Card>
      <section className="my-5 space-y-4" aria-label="Riesgo de la selección">
        <div className="section-title">
          <div>
            <h2>Analizar una selección</h2>
            <p>Riesgo del evento e incertidumbre del modelo</p>
          </div>
          <select
            className="native-select max-w-full"
            aria-label="Selección para análisis de riesgo"
            value={market}
            onChange={(e) => setMarket(e.target.value)}
          >
            {p?.markets.length ? (
              p.markets.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.label}
                </option>
              ))
            ) : (
              <option value="home">Victoria local</option>
            )}
          </select>
        </div>
        {risk.loading ? (
          <Loading />
        ) : risk.error ? (
          <ErrorState message={risk.error} retry={risk.reload} />
        ) : (
          risk.data && <RiskCard report={risk.data} />
        )}
        <Button asChild variant="outline">
          <Link href="/analisis">Comparar escenarios</Link>
        </Button>
      </section>
      <div className="detail-grid">
        <Card className="p-6">
          <div className="section-title">
            <div>
              <h2>Probabilidades del encuentro</h2>
              <p>Modelo Poisson · 90 minutos</p>
            </div>
            <span className="version-tag">v{p?.version || "1.0.0"}</span>
          </div>
          {prediction.error ? (
            <ErrorState message={prediction.error} retry={prediction.reload} />
          ) : p?.available ? (
            <>
              <ProbabilityChart prediction={p} />
              <div className="grid grid-cols-2 gap-3">
                {p.markets.map((m) => (
                  <div key={m.code} className="market-row">
                    <span>{m.label}</span>
                    <strong>{percent(m.probability)}</strong>
                  </div>
                ))}
              </div>
              <h3 className="mb-3 mt-6 text-sm font-medium">
                Marcadores más probables
              </h3>
              <div className="flex flex-wrap gap-2">
                {p.scores.map((s) => (
                  <div className="score-chip" key={`${s.home}-${s.away}`}>
                    <strong>
                      {s.home}–{s.away}
                    </strong>
                    <span>{percent(s.probability)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-5 text-xs text-slate-400">
                Goles esperados del modelo: {p.expected_goals.home?.toFixed(2)}{" "}
                local · {p.expected_goals.away?.toFixed(2)} visitante. No son xG
                observados.
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Calculado {formatDate(p.created_at)} · {p.model}
              </p>
            </>
          ) : (
            <EmptyState
              title="Modelo sin pronóstico disponible"
              message={p?.reason || "Consultando…"}
            />
          )}
        </Card>
        <Card className="p-6">
          <h2 className="mb-4 font-semibold">Cobertura y fuentes</h2>
          <div className="coverage-line">
            <span>Forma reciente</span>
            <strong>
              {form.data?.home.recent.length ? "Disponible" : "Sin historial"}
            </strong>
          </div>
          <div className="coverage-line">
            <span>Estadísticas de partido</span>
            <strong>
              {statistics.data?.available ? "Disponible" : "Sin registros"}
            </strong>
          </div>
          <div className="coverage-line">
            <span>Bajas y suspensiones</span>
            <strong>
              {injuries.data?.available ? "Disponible" : "Sin registros"}
            </strong>
          </div>
          <div className="coverage-line">
            <span>Alineaciones confirmadas</span>
            <strong>
              {lineups.data?.available ? "Proveedor" : "No disponibles"}
            </strong>
          </div>
          <div className="mt-6 rounded-lg bg-blue-500/5 p-4">
            <ShieldCheck size={20} className="mb-3 text-blue-400" />
            <strong className="text-sm">{g.source.name}</strong>
            <p className="mt-2 break-all text-xs text-slate-500">
              ID: {g.source.id}
            </p>
            <p className="mt-2 text-xs text-slate-400">
              Actualizado: {formatDate(g.source.updated_at)}
            </p>
            {g.source.url && (
              <a
                href={g.source.url}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-block text-xs text-blue-400"
              >
                Consultar proveedor ↗
              </a>
            )}
          </div>
          <div className="mt-5 space-y-3">
            {p?.warnings.map((w) => (
              <p key={w} className="text-xs leading-5 text-slate-400">
                • {w}
              </p>
            ))}
          </div>
          <Button asChild className="mt-5 w-full" variant="outline">
            <Link href="/combinadas">Comparar una cuota manual</Link>
          </Button>
        </Card>
      </div>
      <Card className="mt-5 p-6">
        <div className="section-title">
          <div>
            <h2>Forma reciente</h2>
            <p>
              Goles de 90 minutos; misma liga y temporada, disponibles antes del
              corte
            </p>
          </div>
          <select
            aria-label="Número de partidos históricos"
            className="native-select"
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
          >
            {[5, 10, 20].map((n) => (
              <option key={n} value={n}>
                Últimos {n}
              </option>
            ))}
          </select>
        </div>
        {form.error ? (
          <ErrorState message={form.error} retry={form.reload} />
        ) : form.data ? (
          <>
            <div className="grid gap-8 md:grid-cols-2">
              <FormList team={g.home} games={form.data.home.recent} />
              <FormList team={g.away} games={form.data.away.recent} />
            </div>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {[
                [g.home.name, form.data.home],
                [g.away.name, form.data.away],
              ].map(
                ([name, f]) =>
                  typeof f !== "string" && (
                    <div
                      key={String(name)}
                      className="rounded-lg bg-slate-950/40 p-4"
                    >
                      <h3 className="mb-3 text-sm font-medium">
                        {String(name)} · Temporada sincronizada
                      </h3>
                      {["home", "away"].map((v) => {
                        const s = f[v as "home" | "away"];
                        return (
                          <p className="mb-2 text-xs text-slate-400" key={v}>
                            {v === "home" ? "En casa" : "Fuera"}: {s.games}{" "}
                            partidos · {s.goals_for} GF / {s.goals_against} GC
                          </p>
                        );
                      })}
                    </div>
                  ),
              )}
            </div>
          </>
        ) : (
          <Loading />
        )}
      </Card>
      <Card className="mt-5 overflow-hidden">
        <h2 className="p-5 font-semibold">Enfrentamientos directos</h2>
        {form.data?.head_to_head.length ? (
          form.data.head_to_head.map((h) => <GameCard game={h} key={h.id} />)
        ) : (
          <EmptyState title="Sin enfrentamientos sincronizados" />
        )}
      </Card>
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-3">
        <DataBlock title="Estadísticas observadas" detail={statistics.data} />
        <DataBlock title="Lesiones y suspensiones" detail={injuries.data} />
        <DataBlock title="Alineaciones del proveedor" detail={lineups.data} />
      </div>
    </>
  );
}
