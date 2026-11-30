"use client";
import { useState } from "react";
import type { Team } from "@/types/domain";
import { cn } from "@/lib/utils";

const PIXELS = { sm: 28, md: 36, lg: 56, xl: 92 } as const;

/**
 * Official crest from the provider CDN when the team has one (lazy, cached by
 * the browser, never bundled); otherwise a spectral monogram. A crest that
 * fails to load falls back to the monogram too.
 */
export function TeamCrest({
  team,
  size = "md",
  className,
}: {
  team: Team;
  size?: keyof typeof PIXELS;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const px = PIXELS[size];
  if (team.crest && !failed)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- remote crest, no optimizer
      <img
        src={team.crest}
        alt=""
        aria-hidden="true"
        width={px}
        height={px}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className={cn("team-crest", size, className)}
        onError={() => setFailed(true)}
      />
    );
  return (
    <span
      className={cn("team-badge", size === "xl" ? "lg" : size, className)}
      style={{ "--team-color": team.color } as React.CSSProperties}
      aria-hidden="true"
    >
      <span>{team.short_name}</span>
    </span>
  );
}
