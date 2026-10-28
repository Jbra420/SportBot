"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowDownUp,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Filter,
  FlaskConical,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trophy,
} from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { NBAComingSoon } from "@/features/nba/coming-soon";
import {
  competitionPageSchema,
  gamePageSchema,
  predictionSchema,
  type Game,
} from "@/types/domain";
import {
  cn,
  formatDate,
  formatEventDate,
  localDate,
  percent,
} from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DemoNotice,
  EmptyState,
  ErrorState,
  Loading,
} from "@/components/states";
import { GameCard, TeamBadge } from "@/components/game-card";

function Featured({ game }: { game: Game }) {
  const { data } = useApi(`/games/${game.id}/predictions`, predictionSchema);
  const markets =
    data?.markets.filter((m) => ["home", "draw", "away"].includes(m.code)) ||
    [];
  return (
    <Card className="featured-card">
      <div className="section-eyebrow">
        <span className="text-blue-400">ENCUENTRO PARA EXPLORAR</span>
        <Sparkles size={15} />
      </div>
      <p className="mt-4 text-xs text-slate-400">{game.competition.name}</p>
      <div className="featured-teams">
        <div>
          <TeamBadge team={game.home} size="lg" />
          <strong>{game.home.name}</strong>
        </div>
        <span>VS</span>
        <div>
          <TeamBadge team={game.away} size="lg" />
          <strong>{game.away.name}</strong>
        </div>
      </div>
      <p className="text-center text-xs text-slate-400">
        {formatEventDate(game)} ·{" "}
        {game.time_precision === "date" ? "Hora sin verificar" : "UTC−5"}
      </p>
      <div className="mt-6 flex items-center justify-between text-xs">
        <span className="text-slate-300">Probabilidades 1X2</span>
        <span className="text-slate-500">Poisson {data?.version || "—"}</span>
      </div>
      {markets.length ? (
        <>
          <div className="probability-track">
            {markets.map((m, i) => (
              <div
                key={m.code}
                style={{
                  width: percent(m.probability),
                  background: ["#3b82f6", "#64748b", "#2dd4bf"][i],
                }}
              />
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {markets.map((m, i) => (
              <div key={m.code}>
                <strong
                  style={{ color: ["#60a5fa", "#cbd5e1", "#2dd4bf"][i] }}
                  className="text-lg"
                >
                  {percent(m.probability)}
                </strong>
                <span className="mt-1 block text-[11px] text-slate-500">
                  {["Local", "Empate", "Visitante"][i]}
                </span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="py-4 text-sm text-slate-400">
          {data?.reason || "Consultando pronóstico…"}
        </p>
      )}
      <Button asChild variant="outline" className="mt-6 w-full">
        <Link href={`/partidos/${game.id}`}>
          Ver análisis completo
          <ArrowUpRight size={15} />
        </Link>
      </Button>
      <p className="mt-3 text-center text-[10px] text-slate-500">
        Experimental · validación insuficiente ·{" "}
        {game.source.demo ? "historial ficticio" : "datos sincronizados"}
      </p>
    </Card>
  );
}

export function Dashboard() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const sport =
    searchParams.get("sport") === "basketball" ? "basketball" : "football";
  const setSport = (value: string) =>
    router.replace(value === "basketball" ? "/?sport=basketball" : "/", {
      scroll: false,
    });
  const [day, setDay] = useState(localDate);
  const [country, setCountry] = useState("");
  const [league, setLeague] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [observedAt] = useState(() => Date.now());
  const params = new URLSearchParams({
    date: day,
    sport,
    page_size: "100",
    page: String(page),
  });
  if (country) params.set("country", country);
  if (league) params.set("competition", league);
  if (search) params.set("search", search);
  if (status) params.set("status", status);
  const games = useApi(`/games?${params}`, gamePageSchema);
  const competitions = useApi(
    "/competitions?page_size=100",
    competitionPageSchema,
  );
  const items = games.data?.items || [];
  const groups = Object.groupBy(items, (g) => g.competition.id);
  const featured = items.find((g) => g.status === "scheduled");
  const stale =
    games.data?.updated_at &&
    observedAt - new Date(games.data.updated_at).getTime() > 30 * 60 * 1000;
  const countries = [
    ...new Set(competitions.data?.items.map((c) => c.country) || []),
  ];
  const resetPage = () => setPage(1);
  function changeDay(value: string) {
    if (value) {
      setDay(value);
      resetPage();
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="section-eyebrow mb-2 text-blue-400">
            TU VENTAJA ES EL CONTEXTO
          </div>
          <h1>
            Panorama deportivo<span className="heading-dot">.</span>
          </h1>
          <p>
            Todos los encuentros. Los datos que importan. Tu próximo análisis.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="date-chip">
            <CalendarDays size={15} />
            {new Intl.DateTimeFormat("es-EC", {
              day: "numeric",
              month: "long",
              timeZone: "America/Guayaquil",
            }).format(new Date(`${day}T12:00:00-05:00`))}
          </span>
          <Button
            variant="outline"
            size="icon"
            onClick={games.reload}
            aria-label="Actualizar partidos"
          >
            <ArrowDownUp size={16} />
          </Button>
        </div>
      </div>
      {games.data?.demo && <DemoNotice />}
      <div className="hero-panel">
        <div>
          <span className="hero-pill">
            <Activity size={13} /> SPORTBOT INSIGHTS
          </span>
          <h2>La jornada, en perspectiva.</h2>
          <p>
            {games.data?.total ?? "—"} encuentros · {Object.keys(groups).length}{" "}
            competiciones · Análisis de 90 minutos
          </p>
          <Link href="/analisis" className="hero-link">
            Explorar riesgo y evidencia <ArrowRight size={16} />
          </Link>
        </div>
        <div className="hero-graphic" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="pitch">
            <div className="pitch-center" />
            <div className="pitch-mid" />
            <div className="pitch-box left" />
            <div className="pitch-box right" />
            {[
              [20, 25],
              [38, 64],
              [61, 30],
              [76, 66],
              [53, 51],
            ].map(([x, y], i) => (
              <span
                className="pitch-player"
                key={i}
                style={{ left: `${x}%`, top: `${y}%` }}
              />
            ))}
          </div>
          <div className="floating-note">
            <ShieldCheck size={18} />
            <span>
              Probabilidades, <strong>con fundamento.</strong>
            </span>
          </div>
        </div>
        <span className="hero-number">01 / FÚTBOL</span>
      </div>
      <div className="metrics-grid">
        {[
          {
            label: "Partidos encontrados",
            value: games.data?.total ?? "—",
            icon: CalendarDays,
            foot: "Según filtros seleccionados",
            color: "blue",
          },
          {
            label: "En juego",
            value: items.filter((g) => g.status === "live").length,
            icon: Activity,
            foot: "En esta página de resultados",
            color: "green",
          },
          {
            label: "Próximos encuentros",
            value: items.filter((g) => g.status === "scheduled").length,
            icon: Clock3,
            foot: "Pendientes de comenzar",
            color: "purple",
          },
          {
            label: "Competiciones",
            value: Object.keys(groups).length,
            icon: Trophy,
            foot: "Ligas en esta selección",
            color: "amber",
          },
        ].map((m) => (
          <Card key={m.label} className="metric-card">
            <div className="flex items-center justify-between">
              <span>{m.label}</span>
              <span className={`metric-icon ${m.color}`}>
                <m.icon size={16} />
              </span>
            </div>
            <strong>{m.value}</strong>
            <small>{m.foot}</small>
          </Card>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="min-w-0">
          <div className="section-title">
            <div>
              <h2>
                Centro de partidos <span>{games.data?.total ?? 0}</span>
              </h2>
              <p>Una mirada completa a la jornada</p>
            </div>
            <div className="sport-tabs" aria-label="Deporte">
              {["football", "basketball"].map((s) => (
                <button
                  key={s}
                  aria-pressed={sport === s}
                  className={cn(sport === s && "selected")}
                  onClick={() => {
                    setSport(s);
                    resetPage();
                  }}
                >
                  {s === "football" ? "⚽ Fútbol" : "🏀 NBA"}
                  {s === "basketball" && <small>Pronto</small>}
                </button>
              ))}
            </div>
          </div>
          <Card className="match-center">
            <div className="date-navigation">
              <button
                aria-label="Día anterior"
                onClick={() => {
                  const d = new Date(`${day}T12:00:00-05:00`);
                  d.setDate(d.getDate() - 1);
                  changeDay(d.toISOString().slice(0, 10));
                }}
              >
                <ChevronLeft size={16} />
              </button>
              <div className="date-options">
                {[-2, -1, 0, 1, 2, 3].map((offset) => {
                  const date = localDate(offset);
                  return (
                    <button
                      key={offset}
                      className={cn(day === date && "selected")}
                      onClick={() => changeDay(date)}
                    >
                      <span>
                        {offset === 0
                          ? "HOY"
                          : new Intl.DateTimeFormat("es-EC", {
                              weekday: "short",
                              timeZone: "America/Guayaquil",
                            })
                              .format(new Date(`${date}T12:00:00-05:00`))
                              .replace(".", "")
                              .toUpperCase()}
                      </span>
                      <strong>{date.slice(-2)}</strong>
                    </button>
                  );
                })}
              </div>
              <label className="calendar-picker">
                <CalendarDays size={17} />
                <Input
                  type="date"
                  aria-label="Fecha de partidos"
                  value={day}
                  onChange={(e) => changeDay(e.target.value)}
                />
              </label>
            </div>
            <div className="filter-bar">
              <label className="search-field">
                <Search size={16} />
                <Input
                  aria-label="Buscar equipo"
                  placeholder="Buscar equipo…"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    resetPage();
                  }}
                />
              </label>
              <label className="filter-select">
                <Filter size={13} />
                <select
                  aria-label="Filtrar país"
                  value={country}
                  onChange={(e) => {
                    setCountry(e.target.value);
                    setLeague("");
                    resetPage();
                  }}
                >
                  <option value="">Todos los países</option>
                  {countries.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="filter-select">
                <SlidersHorizontal size={13} />
                <select
                  aria-label="Filtrar liga"
                  value={league}
                  onChange={(e) => {
                    setLeague(e.target.value);
                    resetPage();
                  }}
                >
                  <option value="">Todas las ligas</option>
                  {competitions.data?.items
                    .filter((c) => !country || c.country === country)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            <div className="status-tabs">
              {[
                ["", "Todos"],
                ["live", "En vivo"],
                ["scheduled", "Próximos"],
                ["finished", "Finalizados"],
                ["postponed", "Aplazados"],
                ["cancelled", "Cancelados"],
              ].map(([v, l]) => (
                <button
                  key={v}
                  className={cn(status === v && "selected")}
                  onClick={() => {
                    setStatus(v);
                    resetPage();
                  }}
                >
                  {v === "live" && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  )}
                  {l}
                </button>
              ))}
            </div>
            {sport === "basketball" ? (
              <NBAComingSoon />
            ) : games.loading ? (
              <div className="p-5">
                <Loading />
              </div>
            ) : games.error ? (
              <div className="p-5">
                <ErrorState message={games.error} retry={games.reload} />
              </div>
            ) : items.length === 0 ? (
              <div className="pb-6 text-center">
                <EmptyState />
                <Link href="/competiciones" className="text-sm text-blue-400">
                  Explorar historial y competiciones →
                </Link>
              </div>
            ) : (
              Object.entries(groups).map(
                ([id, rows]) =>
                  rows && (
                    <div className="league-group" key={id}>
                      <div className="league-heading">
                        <span className="league-emblem">
                          <Trophy size={15} />
                        </span>
                        <strong>{rows[0].competition.name}</strong>
                        <span>{rows[0].competition.country}</span>
                        <small>{rows.length} partidos</small>
                      </div>
                      {rows.map((g) => (
                        <GameCard game={g} key={g.id} />
                      ))}
                    </div>
                  ),
              )
            )}
            <div className="match-center-footer">
              <span className={cn(stale && "text-amber-400")}>
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    stale ? "bg-amber-400" : "bg-slate-500",
                  )}
                />
                {games.data?.updated_at
                  ? `${stale ? "Datos desactualizados · " : "Actualizado "}${formatDate(games.data.updated_at)}`
                  : "Sin datos sincronizados"}
              </span>
              <span>UTC−5</span>
            </div>
            {(games.data?.total || 0) > 100 && (
              <div className="flex items-center justify-center gap-4 p-3">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Anterior
                </Button>
                <span className="text-xs">Página {page}</span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page * 100 >= (games.data?.total || 0)}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Siguiente
                </Button>
              </div>
            )}
          </Card>
          <div className="responsible-note">
            <ShieldCheck size={16} />
            <p>
              <strong>El análisis empieza por la calidad de los datos.</strong>{" "}
              Revisa siempre la cobertura, las fuentes y la fecha de
              actualización de cada encuentro.
            </p>
          </div>
        </section>
        <aside className="insights-column">
          {featured ? (
            <Featured key={featured.id} game={featured} />
          ) : (
            <Card className="p-6">
              <EmptyState
                title="Sin encuentro destacado"
                message="Selecciona una jornada con partidos programados para explorar sus probabilidades."
              />
            </Card>
          )}
          <Card className="assistant-promo">
            <span className="assistant-icon">
              <Sparkles size={20} />
            </span>
            <span className="ai-tag">ASISTENTE IA</span>
            <h3>
              Una segunda mirada
              <br />a tu análisis.
            </h3>
            <p>
              Pregunta por un partido, compara equipos o interpreta un mercado
              con contexto.
            </p>
            <Link href="/asistente">
              Abrir asistente
              <ArrowRight size={15} />
            </Link>
          </Card>
          <div className="method-note">
            <FlaskConical size={16} />
            <div>
              <strong>Transparencia por diseño</strong>
              <p>
                Sin porcentajes inventados. Cada pronóstico conserva su modelo,
                historial y fuentes.
              </p>
              <Link href="/historial">
                Consultar historial <ChevronRight size={12} />
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
