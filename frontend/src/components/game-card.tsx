import Link from "next/link";
import { ChevronRight, MapPin } from "lucide-react";
import type { Game, Team } from "@/types/domain";
import { formatTime, formatEventDate } from "@/lib/utils";
export const statusLabels = {
  scheduled: "Programado",
  live: "En vivo",
  finished: "Finalizado",
  postponed: "Aplazado",
  cancelled: "Cancelado",
};
export function TeamBadge({
  team,
  size = "md",
}: {
  team: Team;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <span
      className={`team-badge ${size}`}
      style={{ "--team-color": team.color } as React.CSSProperties}
      aria-hidden="true"
    >
      <span>{team.short_name}</span>
    </span>
  );
}
export function StatusBadge({ game }: { game: Game }) {
  return (
    <span className={`status-badge ${game.status}`}>
      {game.status === "live" && <i />}
      {statusLabels[game.status]}
      {game.status === "live" && game.elapsed ? ` · ${game.elapsed}′` : ""}
    </span>
  );
}
export function GameCard({ game }: { game: Game }) {
  const score = game.home_score !== null && game.away_score !== null;
  return (
    <Link
      href={`/partidos/${game.id}`}
      className="game-row group"
      aria-label={`Analizar ${game.home.name} contra ${game.away.name}`}
    >
      <div className="game-time">
        <strong>
          {game.time_precision === "date"
            ? formatEventDate(game)
            : formatTime(game.starts_at)}
        </strong>
        <StatusBadge game={game} />
      </div>
      <div className="game-team home">
        <span>{game.home.name}</span>
        <TeamBadge team={game.home} size="sm" />
      </div>
      <div
        className={`game-score ${game.status === "live" ? "text-emerald-400" : ""}`}
      >
        {score ? (
          <>
            {game.home_score}
            <span>:</span>
            {game.away_score}
          </>
        ) : (
          <span className="versus">VS</span>
        )}
      </div>
      <div className="game-team">
        <TeamBadge team={game.away} size="sm" />
        <span>{game.away.name}</span>
      </div>
      <div className="game-venue">
        <MapPin size={12} />
        {game.venue?.replace("Estadio ", "") || "Sede por confirmar"}
      </div>
      <ChevronRight
        size={16}
        className="text-slate-600 group-hover:text-blue-400"
      />
    </Link>
  );
}
