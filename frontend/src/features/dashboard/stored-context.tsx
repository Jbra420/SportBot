"use client";
import Link from "next/link";
import { ArrowRight, Bookmark, History } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useSavedMatchups } from "@/hooks/use-saved-matchups";
import { gamePageSchema, type Competition } from "@/types/domain";
import { matchupTeamsSchema } from "@/types/matchup";
import { Card } from "@/components/ui/card";
import { GameCard } from "@/components/game-card";

const MAX_ATTEMPTS = 5;

/**
 * Shown when the selected day has no games: the latest finished games already
 * stored, so the dashboard opens on real history instead of empty counters.
 * It reads stored data only and never presents history as the current matchday.
 */
export function LatestStoredResults({
  competitions,
}: {
  competitions: Competition[];
}) {
  const [competition, ...rest] = competitions.slice(0, MAX_ATTEMPTS);
  const results = useApi(
    competition
      ? `/competitions/${competition.id}/games?period=finished&page_size=5`
      : null,
    gamePageSchema,
  );
  if (!competition || results.loading) return null;
  // Competitions without stored results (e.g. a configured but unsynced
  // league) fall through to the next one.
  if (results.error || !results.data?.items.length)
    return <LatestStoredResults competitions={rest} />;
  return (
    <section
      className="stored-results"
      aria-labelledby="stored-results-title"
      data-testid="stored-results"
    >
      <div className="stored-results-heading">
        <span className="league-emblem">
          <History size={15} />
        </span>
        <div>
          <h3 id="stored-results-title">Últimos resultados almacenados</h3>
          <p>{competition.name} · historial, no representa la jornada actual</p>
        </div>
        <Link href={`/competiciones/${competition.id}`}>
          Analizar competición <ArrowRight size={14} />
        </Link>
      </div>
      {results.data.items.map((g) => (
        <GameCard game={g} key={g.id} />
      ))}
    </section>
  );
}

/** Saved matchup pairs from this browser, as one-click shortcuts. */
export function FavoriteShortcuts({ demo }: { demo: boolean }) {
  const favorites = useSavedMatchups();
  const items = favorites.items.filter((f) => f.demo === demo).slice(0, 5);
  const teams = useApi(
    items.length ? "/matchups/teams" : null,
    matchupTeamsSchema,
  );
  const name = (id: string) =>
    teams.data?.items.find((t) => t.id === id)?.name ??
    (teams.loading ? "…" : "Equipo no disponible");
  return (
    <Card className="favorite-shortcuts" data-testid="favorite-shortcuts">
      <div className="section-eyebrow">
        <span className="text-primary">TUS PAREJAS</span>
        <Bookmark size={15} />
      </div>
      {items.length ? (
        <ul>
          {items.map(({ selection }) => (
            <li key={`${selection.home_team}:${selection.away_team}`}>
              <Link
                href={`/enfrentamientos?${new URLSearchParams({
                  home: selection.home_team,
                  away: selection.away_team,
                })}`}
              >
                <span>
                  {name(selection.home_team)} <small>vs</small>{" "}
                  {name(selection.away_team)}
                </span>
                <ArrowRight size={14} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p>
          Aún no guardaste parejas. Analiza dos equipos y guárdalos para volver
          con un clic.
        </p>
      )}
      <Link href="/enfrentamientos" className="favorite-shortcuts-cta">
        Elegir otra pareja <ArrowRight size={14} />
      </Link>
    </Card>
  );
}
