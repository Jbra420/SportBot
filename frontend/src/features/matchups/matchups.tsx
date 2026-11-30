"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeftRight, RefreshCw, Search } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { api } from "@/services/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DemoNotice,
  EmptyState,
  ErrorState,
  Loading,
} from "@/components/states";
import {
  matchupInputSchema,
  matchupReportSchema,
  matchupTeamsSchema,
  type MatchupReport,
} from "@/types/matchup";
import { MatchupAnalysisReport } from "./matchup-report";
import { FocusGeometry } from "@/components/focus-geometry";
import { TeamBadge } from "@/components/game-card";
import { MatchupFavorites } from "./matchup-favorites";
import { RefreshSummary } from "./refresh-summary";
import {
  providerStatusSchema,
  refreshReportSchema,
  type RefreshReport,
} from "@/types/refresh";

export function Matchups() {
  const params = useSearchParams(),
    router = useRouter();
  const catalog = useApi("/matchups/teams", matchupTeamsSchema);
  const [home, setHome] = useState(params.get("home") ?? "");
  const [away, setAway] = useState(params.get("away") ?? "");
  const [report, setReport] = useState<MatchupReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const provider = useApi("/providers/football-data", providerStatusSchema);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshed, setRefreshed] = useState<RefreshReport | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const revision = useRef(0);
  useEffect(
    () => () => {
      revision.current += 1;
    },
    [],
  );
  function invalidate() {
    revision.current += 1;
    setBusy(false);
    setError(null);
    setReport(null);
    setRefreshed(null);
    setRefreshError(null);
  }
  const choices = catalog.data?.items ?? [];
  const valid =
    matchupInputSchema.safeParse({ home_team: home, away_team: away })
      .success &&
    choices.some((t) => t.id === home) &&
    choices.some((t) => t.id === away);
  async function refresh() {
    if (!valid || busy || refreshing) return;
    const current = ++revision.current;
    setRefreshing(true);
    setRefreshError(null);
    setRefreshed(null);
    try {
      const result = await api("/matchups/refresh", refreshReportSchema, {
        method: "POST",
        body: JSON.stringify({ home_team: home, away_team: away }),
      });
      if (current !== revision.current) return;
      setRefreshed(result);
      provider.reload();
      setRefreshing(false);
      await analyze(true);
    } catch (e) {
      if (current === revision.current)
        setRefreshError(
          e instanceof Error ? e.message : "No se pudo actualizar la forma.",
        );
    } finally {
      if (current === revision.current) setRefreshing(false);
    }
  }
  async function analyze(keepRefresh = false) {
    if (!valid || busy) return;
    const selection = matchupInputSchema.parse({
      home_team: home,
      away_team: away,
    });
    const current = ++revision.current;
    setBusy(true);
    setError(null);
    setReport(null);
    if (!keepRefresh) setRefreshed(null);
    router.replace(`/enfrentamientos?${new URLSearchParams({ home, away })}`, {
      scroll: false,
    });
    try {
      const result = await api("/matchups/analyze", matchupReportSchema, {
        method: "POST",
        body: JSON.stringify(selection),
      });
      if (current === revision.current) setReport(result);
    } catch (e) {
      if (current === revision.current)
        setError(
          e instanceof Error ? e.message : "No se pudo completar el análisis.",
        );
    } finally {
      if (current === revision.current) setBusy(false);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="section-eyebrow mb-2 text-primary">
            EMPIEZA POR LOS EQUIPOS
          </div>
          <h1>Analizar enfrentamiento</h1>
          <p>
            Elige los rivales y reúne su historial, duelos directos y últimos
            cinco partidos.
          </p>
        </div>
      </div>
      {catalog.data?.demo && <DemoNotice />}
      <Card className="matchup-form mb-6 space-y-4">
        <FocusGeometry className="form-geometry" />
        <ol className="analysis-steps" aria-label="Cómo iniciar un análisis">
          <li data-current={!valid}>
            <span>01</span>Elige equipos
          </li>
          <li data-current={valid && !report}>
            <span>02</span>Inicia el análisis
          </li>
          <li data-current={!!report}>
            <span>03</span>Explora los datos
          </li>
        </ol>
        <h2 className="font-semibold">¿Qué equipos quieres comparar?</h2>
        <p className="text-sm leading-6 text-muted">
          Elige dos equipos para comparar su forma reciente, sus duelos directos
          y el historial disponible.
        </p>
        {catalog.loading ? (
          <Loading />
        ) : catalog.error ? (
          <ErrorState message={catalog.error} retry={catalog.reload} />
        ) : choices.length < 2 ? (
          <EmptyState
            title="Faltan equipos con datos disponibles"
            message="Importa el historial gratuito incluido para comparar dos equipos. No se cargan equipos ficticios como sustituto."
          />
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void analyze();
            }}
          >
            <div className="grid items-end gap-4 md:grid-cols-[1fr_auto_1fr]">
              {[
                {
                  label: "Equipo local",
                  value: home,
                  other: away,
                  setter: setHome,
                },
                {
                  label: "Equipo visitante",
                  value: away,
                  other: home,
                  setter: setAway,
                },
              ].map((s, index) => (
                <div key={s.label} className="contents">
                  {index === 1 && (
                    <Button
                      type="button"
                      variant="outline"
                      className="matchup-swap"
                      size="icon"
                      aria-label="Intercambiar equipos"
                      onClick={() => {
                        invalidate();
                        setHome(away);
                        setAway(home);
                      }}
                    >
                      <ArrowLeftRight size={16} />
                      <span className="sr-only">Intercambiar equipos</span>
                    </Button>
                  )}
                  <label className="team-picker">
                    <span className="team-picker-caption">
                      {s.label}
                      <span aria-hidden="true">
                        {index === 0 ? "CASA" : "FUERA"}
                      </span>
                    </span>
                    <span className="team-picker-face" aria-hidden="true">
                      {choices.find((t) => t.id === s.value) ? (
                        <>
                          <TeamBadge
                            team={choices.find((t) => t.id === s.value)!}
                            size="sm"
                          />
                          {choices.find((t) => t.id === s.value)!.name}
                        </>
                      ) : (
                        <>
                          <span className="picker-placeholder">
                            {index === 0 ? "01" : "02"}
                          </span>
                          Elige tu equipo
                        </>
                      )}
                    </span>
                    <select
                      className="native-select mt-2 w-full min-w-0"
                      aria-label={s.label}
                      value={s.value}
                      onChange={(e) => {
                        invalidate();
                        s.setter(e.target.value);
                      }}
                    >
                      <option value="">Selecciona un equipo</option>
                      {s.value && !choices.some((t) => t.id === s.value) && (
                        <option value={s.value}>
                          Equipo no disponible · elige otro
                        </option>
                      )}
                      {choices
                        .filter((t) => t.id !== s.other || t.id === s.value)
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>
              ))}
            </div>
            {home && home === away && (
              <p role="alert" className="mt-3 text-sm text-warning">
                Elige dos equipos distintos.
              </p>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <Button
                type="submit"
                className="w-full md:w-auto"
                disabled={!valid || busy}
              >
                <Search size={16} />
                {busy ? "Analizando datos…" : "Analizar enfrentamiento"}
              </Button>
              {provider.data?.available && !catalog.data?.demo && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full md:w-auto"
                  disabled={!valid || busy || refreshing}
                  onClick={() => void refresh()}
                >
                  <RefreshCw
                    size={16}
                    className={refreshing ? "animate-spin" : undefined}
                  />
                  {refreshing ? "Actualizando forma…" : "Actualizar forma"}
                </Button>
              )}
              <span className="text-xs text-muted">
                Historial completo · duelos directos · últimos 5 · fuentes y
                ausencias
              </span>
            </div>
            {provider.data &&
              !provider.data.available &&
              !catalog.data?.demo && (
                <p className="mt-3 text-xs text-muted">
                  Actualización en línea desactivada: {provider.data.message}.
                  Se analiza solo lo almacenado.
                </p>
              )}
            {provider.data?.available && (
              <p className="mt-3 text-xs text-muted">
                Actualizar consulta football-data.org (hasta 3 solicitudes,
                caché de {provider.data.cache_hours} h) · hoy{" "}
                {provider.data.used_today}/{provider.data.daily_budget}.
              </p>
            )}
          </form>
        )}
      </Card>
      {catalog.data && choices.length >= 2 && (
        <MatchupFavorites
          home={home}
          away={away}
          teams={choices}
          demo={catalog.data.demo}
          valid={valid}
          onChoose={(nextHome, nextAway) => {
            invalidate();
            setHome(nextHome);
            setAway(nextAway);
            router.replace(
              `/enfrentamientos?${new URLSearchParams({ home: nextHome, away: nextAway })}`,
              { scroll: false },
            );
          }}
        />
      )}
      {refreshing && (
        <p role="status" className="mb-4 text-sm text-muted">
          Consultando los últimos partidos de ambos equipos y sus duelos
          directos…
        </p>
      )}
      {refreshError && (
        <ErrorState message={refreshError} retry={() => void refresh()} />
      )}
      {refreshed && <RefreshSummary report={refreshed} />}
      {busy && <Loading />}
      {error && <ErrorState message={error} retry={() => void analyze()} />}
      {report && <MatchupAnalysisReport report={report} />}
      {!report && !busy && !error && choices.length >= 2 && (
        <p className="text-sm leading-6 text-muted">
          Selecciona ambos equipos y pulsa el botón para comenzar. Cambiar los
          equipos retira el informe anterior; el análisis se ejecuta solo cuando
          lo solicitas.
        </p>
      )}
    </>
  );
}
