import type { Performance } from "@/types/analysis";

const labels = {
  win: { short: "G", long: "Victoria" },
  draw: { short: "E", long: "Empate" },
  loss: { short: "P", long: "Derrota" },
} as const;

const day = new Intl.DateTimeFormat("es-EC", {
  day: "numeric",
  month: "short",
  timeZone: "America/Guayaquil",
});

/**
 * Compact G/E/P streak of observed 90-minute results, most recent first.
 * Letters carry the meaning; colour only reinforces it.
 */
export function FormStrip({ form }: { form: Performance["form"] }) {
  if (!form.length) return null;
  const ordered = [...form].sort((a, b) =>
    b.starts_at.localeCompare(a.starts_at),
  );
  return (
    <div className="form-strip">
      <ol aria-label="Racha de resultados, del más reciente al más antiguo">
        {ordered.map((r) => {
          const label = `${labels[r.result].long} ${r.goals_for}-${r.goals_against} ${r.venue === "home" ? "en casa" : "fuera"} ante ${r.opponent}, ${day.format(new Date(r.starts_at))}`;
          return (
            <li
              key={r.game_id}
              className={`form-chip ${r.result}`}
              title={label}
            >
              <span aria-hidden="true">{labels[r.result].short}</span>
              <span className="sr-only">{label}</span>
            </li>
          );
        })}
      </ol>
      <span className="form-strip-note" aria-hidden="true">
        ← más reciente
      </span>
    </div>
  );
}
