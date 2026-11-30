"use client";
import { CheckCircle2, CircleAlert, Clock3, Link2Off } from "lucide-react";
import { formatDate } from "@/lib/utils";
import type { RefreshReport } from "@/types/refresh";

const icons = {
  updated: CheckCircle2,
  cached: Clock3,
  unlinked: Link2Off,
  error: CircleAlert,
  no_reference: Clock3,
  skipped: Link2Off,
} as const;

function Row({
  label,
  status,
  message,
  observedAt,
  saved,
  known,
}: {
  label: string;
  status: keyof typeof icons;
  message: string;
  observedAt: string | null;
  saved: number;
  known: number;
}) {
  const Icon = icons[status];
  return (
    <li className={`refresh-row ${status}`}>
      <Icon size={16} aria-hidden="true" />
      <div className="min-w-0">
        <strong>{label}</strong>
        <p>
          {message}
          {observedAt && ` · consultado ${formatDate(observedAt)}`}
        </p>
        {(saved > 0 || known > 0) && (
          <p>
            {saved} encuentros guardados o actualizados
            {known > 0 && ` · ${known} ya estaban en otra fuente`}
          </p>
        )}
      </div>
    </li>
  );
}

/** What the last on-demand refresh did, per team and for head-to-head. */
export function RefreshSummary({ report }: { report: RefreshReport }) {
  const skipped = [...new Set(report.teams.flatMap((t) => t.skipped))];
  return (
    <section
      className="refresh-summary"
      aria-label="Resultado de la actualización"
      data-testid="refresh-summary"
    >
      <div className="refresh-summary-head">
        <h3>Actualización · football-data.org</h3>
        <span>
          {report.requests_used} solicitudes usadas · caché {report.cache_hours}{" "}
          h · tope {report.daily_budget}/día
        </span>
      </div>
      <ul>
        {report.teams.map((t) => (
          <Row
            key={t.team_id}
            label={t.name}
            status={t.status}
            message={t.message}
            observedAt={t.observed_at}
            saved={t.games_saved}
            known={t.already_stored}
          />
        ))}
        <Row
          label="Duelos directos"
          status={report.head_to_head.status}
          message={report.head_to_head.message}
          observedAt={report.head_to_head.observed_at}
          saved={report.head_to_head.games_saved}
          known={report.head_to_head.already_stored}
        />
      </ul>
      {skipped.length > 0 && (
        <details>
          <summary>{skipped.length} avisos de correspondencia o datos</summary>
          <ul className="refresh-skipped">
            {skipped.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
