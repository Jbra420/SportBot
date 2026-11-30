import { useId } from "react";
import { cn } from "@/lib/utils";

const RAYS = [
  { y: 19, color: "var(--gold)" },
  { y: 25, color: "var(--magenta)" },
  { y: 31, color: "var(--violet)" },
  { y: 37, color: "var(--primary)" },
  { y: 43, color: "var(--teal)" },
];

/**
 * SportBot "Prisma" mark: a ball patch (hexagon) holding a prism that splits a
 * beam of data into five rays, the last five games. `live` animates the beam
 * and rays (also used as the loading indicator); reduced motion stops it.
 */
export function PrismaMark({
  size = 44,
  live = false,
  title,
  className,
}: {
  size?: number;
  live?: boolean;
  title?: string;
  className?: string;
}) {
  const gradient = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={cn("prisma-mark", live && "is-live", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#39e6ff" />
          <stop offset="0.5" stopColor="#8b6cff" />
          <stop offset="1" stopColor="#ff4fd8" />
        </linearGradient>
      </defs>
      <polygon
        points="32,4 56,18 56,46 32,60 8,46 8,18"
        fill="var(--surface-solid)"
        stroke={`url(#${gradient})`}
        strokeWidth="1.8"
      />
      <line
        className="prisma-beam"
        x1="2"
        y1="35"
        x2="24"
        y2="31"
        stroke="var(--foreground)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <polygon
        points="32,15 46,41 18,41"
        fill="rgba(237,235,255,.06)"
        stroke="var(--foreground)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <g strokeWidth="2" strokeLinecap="round">
        {RAYS.map((ray, index) => (
          <line
            key={ray.y}
            className="prisma-ray"
            style={{ animationDelay: `${index * 0.12}s` }}
            x1="38"
            y1="31"
            x2="63"
            y2={ray.y}
            stroke={ray.color}
          />
        ))}
      </g>
    </svg>
  );
}

/** Loading indicator built from the mark. */
export function PrismaLoader({
  label = "Cargando datos…",
}: {
  label?: string;
}) {
  return (
    <div className="prisma-loader" role="status">
      <PrismaMark size={40} live />
      <span>{label}</span>
    </div>
  );
}
