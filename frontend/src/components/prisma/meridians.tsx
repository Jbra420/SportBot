import type { Game } from "@/types/domain";

/**
 * "Meridianos": one light path per head-to-head game between both crests,
 * coloured by the winner from the first team's side; a pulse travels along it.
 */
export function Meridians({
  games,
  homeId,
}: {
  games: Game[];
  homeId: string;
}) {
  const played = games.filter(
    (g) => g.regulation_home !== null && g.regulation_away !== null,
  );
  const lines = played.slice(0, 10).map((g, index) => {
    const homeGoals =
      g.home.id === homeId ? g.regulation_home! : g.regulation_away!;
    const awayGoals =
      g.home.id === homeId ? g.regulation_away! : g.regulation_home!;
    const color =
      homeGoals > awayGoals
        ? "var(--gold)"
        : homeGoals < awayGoals
          ? "var(--magenta)"
          : "var(--violet)";
    // Lens-shaped arcs, alternating above and below: together they draw a vesica.
    const bend = (index % 2 ? -1 : 1) * (26 + Math.floor(index / 2) * 22);
    return {
      key: g.id,
      color,
      d: `M0 100 C 80 ${100 + bend}, 220 ${100 + bend}, 300 100`,
      delay: `${(index * 0.35).toFixed(2)}s`,
    };
  });
  if (!lines.length) return null;
  return (
    <svg
      className="meridians"
      viewBox="0 0 300 200"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {lines.map((line) => (
        <g key={line.key}>
          <path
            d={line.d}
            fill="none"
            stroke={line.color}
            strokeWidth="0.8"
            opacity="0.3"
          />
          <path
            className="meridian-pulse"
            d={line.d}
            fill="none"
            stroke={line.color}
            strokeWidth="1.8"
            strokeLinecap="round"
            style={{ animationDelay: line.delay }}
          />
        </g>
      ))}
    </svg>
  );
}
