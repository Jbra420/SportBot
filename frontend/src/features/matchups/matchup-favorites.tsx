"use client";
import { useState } from "react";
import { Bookmark, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useSavedMatchups } from "@/hooks/use-saved-matchups";
import type { Team } from "@/types/domain";

export function MatchupFavorites({
  home,
  away,
  teams,
  demo,
  valid,
  onChoose,
}: {
  home: string;
  away: string;
  teams: Team[];
  demo: boolean;
  valid: boolean;
  onChoose: (home: string, away: string) => void;
}) {
  const favorites = useSavedMatchups();
  const [message, setMessage] = useState<string | null>(null);
  const items = favorites.items.filter((item) => item.demo === demo);
  const saved = items.some(
    (s) => s.selection.home_team === home && s.selection.away_team === away,
  );
  return (
    <Card
      className="mb-6 min-w-0 space-y-3 p-4 sm:p-5"
      data-testid="matchup-favorites"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Bookmark size={16} aria-hidden="true" />
          Enfrentamientos favoritos
        </h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!valid || saved}
          onClick={() => {
            if (
              favorites.update(
                { selection: { home_team: home, away_team: away }, demo },
                false,
              )
            )
              setMessage("Pareja guardada en este navegador.");
          }}
        >
          {saved ? "Pareja guardada" : "Guardar pareja"}
        </Button>
      </div>
      <p className="text-xs leading-6 text-muted">
        Guarda hasta 20 parejas en este navegador. Preparar una pareja conserva
        las localías y espera tu clic en Analizar; no guarda ni actualiza
        resultados.
      </p>
      {items.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {items.map((item) => {
            const a = teams.find((t) => t.id === item.selection.home_team),
              b = teams.find((t) => t.id === item.selection.away_team);
            const label = `${a?.name ?? "Equipo no disponible"} vs ${b?.name ?? "Equipo no disponible"}`;
            return (
              <li
                key={`${item.selection.home_team}:${item.selection.away_team}`}
                className="flex max-w-full items-center gap-1 rounded-xl border border-border bg-surface-muted p-1"
              >
                <button
                  type="button"
                  className="min-h-10 min-w-0 break-words px-3 py-2 text-left text-xs text-primary disabled:opacity-50"
                  disabled={!a || !b}
                  onClick={() => {
                    setMessage(null);
                    onChoose(
                      item.selection.home_team,
                      item.selection.away_team,
                    );
                  }}
                  aria-label={`Preparar ${label}`}
                >
                  {label}
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="shrink-0"
                  aria-label={`Retirar favorito ${label}`}
                  onClick={() => {
                    if (favorites.update(item, true))
                      setMessage("Pareja retirada de favoritos.");
                  }}
                >
                  <X size={14} aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {message && (
        <p className="text-xs text-primary" role="status">
          {message}
        </p>
      )}
      {favorites.error && (
        <p className="text-xs text-warning" role="alert">
          {favorites.error}
        </p>
      )}
    </Card>
  );
}
