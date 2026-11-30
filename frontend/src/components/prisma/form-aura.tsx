import { useId } from "react";
import type { Team } from "@/types/domain";
import type { Performance } from "@/types/analysis";
import { TeamCrest } from "./team-crest";

const COLORS = { win: "var(--win)", draw: "var(--draw)", loss: "var(--loss)" };
const POINTS = { win: 3, draw: 1, loss: 0 };
const WORDS = { win: "victoria", draw: "empate", loss: "derrota" };
const R = 78;
const CIRCUMFERENCE = 2 * Math.PI * R;

/**
 * "Aura de forma": one arc per recent game around the crest, most recent at
 * the top going clockwise; the halo breathes brighter with more points.
 * Pure SVG + CSS; motion stops with prefers-reduced-motion.
 */
export function FormAura({
  team,
  form,
  size = 220,
  reverse = false,
}: {
  team: Team;
  form: Performance["form"];
  size?: number;
  reverse?: boolean;
}) {
  const recent = [...form]
    .sort((a, b) => b.starts_at.localeCompare(a.starts_at))
    .slice(0, 5);
  const slots = Math.max(recent.length, 5);
  const segment = CIRCUMFERENCE / slots;
  const points = recent.reduce((sum, r) => sum + POINTS[r.result], 0);
  const energy = recent.length ? points / (recent.length * 3) : 0;
  const glow = useId();
  const tone =
    energy >= 0.6 ? "#ffc857" : energy >= 0.34 ? "#8b6cff" : "#ff4fd8";
  const label = recent.length
    ? `${team.name}: ${recent.map((r) => WORDS[r.result]).join(", ")} (del más reciente al más antiguo)`
    : `${team.name}: sin resultados recientes`;
  return (
    <div className="form-aura" style={{ width: size, height: size }}>
      <svg viewBox="0 0 200 200" role="img" aria-label={label}>
        <defs>
          <radialGradient id={glow}>
            <stop offset="0.5" stopColor={tone} stopOpacity="0" />
            <stop
              offset="0.8"
              stopColor={tone}
              stopOpacity={0.06 + energy * 0.24}
            />
            <stop offset="1" stopColor={tone} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle
          className="aura-halo"
          cx="100"
          cy="100"
          r="100"
          fill={`url(#${glow})`}
        />
        <g className={reverse ? "aura-ring is-reverse" : "aura-ring"}>
          {Array.from({ length: slots }, (_, index) => {
            const result = recent[index]?.result;
            return (
              <circle
                key={index}
                cx="100"
                cy="100"
                r={R}
                fill="none"
                stroke={result ? COLORS[result] : "var(--border-strong)"}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={`${segment - 16} ${CIRCUMFERENCE - segment + 16}`}
                strokeDashoffset={-index * segment}
                transform="rotate(-90 100 100)"
              />
            );
          })}
        </g>
        <circle
          className="aura-orbit"
          cx="100"
          cy="100"
          r="64"
          fill="none"
          stroke="var(--muted)"
          strokeWidth="0.6"
          strokeDasharray="2 6"
          opacity="0.5"
        />
      </svg>
      <span className="form-aura-crest">
        <TeamCrest team={team} size="xl" />
      </span>
    </div>
  );
}
