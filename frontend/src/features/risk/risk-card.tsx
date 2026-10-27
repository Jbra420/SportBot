import { Card } from "@/components/ui/card";
import { percent, formatDate } from "@/lib/utils";
import type { Risk } from "@/types/risk";
import { API_BASE } from "@/services/api";

export function RiskCard({
  report,
  saved = false,
}: {
  report: Risk;
  saved?: boolean;
}) {
  const e = report.evidence;
  return (
    <Card className="p-5 min-w-0" data-testid="risk-card">
      <p className="section-eyebrow text-blue-400">
        {report.demo ? "DEMOSTRACIÓN FICTICIA" : "ANÁLISIS DE RIESGO"}
      </p>
      <h3 className="mt-3 font-semibold">
        {report.event} · {report.label}
      </h3>
      <p className="mt-2 text-xs leading-5 text-slate-400">{report.rules}</p>
      {!report.available ? (
        <p role="status" className="my-5 text-amber-300">
          <strong>No evaluable.</strong> {report.reason}
        </p>
      ) : (
        <dl className="my-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-blue-500/10 p-3">
            <dt className="text-xs text-slate-400">Probabilidad estimada</dt>
            <dd className="mt-2 text-xl font-semibold">
              {percent(report.probability!)}
            </dd>
          </div>
          <div className="rounded-lg bg-slate-950/50 p-3">
            <dt className="text-xs text-slate-400">
              No se cumple · riesgo del evento
            </dt>
            <dd className="mt-2 text-xl font-semibold">
              {percent(report.failure_probability!)}
            </dd>
          </div>
          <div className="rounded-lg bg-slate-950/50 p-3">
            <dt className="text-xs text-slate-400">Cuota justa teórica</dt>
            <dd className="mt-2 text-xl font-semibold">
              {report.fair_odds?.toFixed(2) ?? "Sin estimación"}
            </dd>
          </div>
        </dl>
      )}
      <p className="my-3 text-xs text-slate-400">{report.odds_basis}</p>
      {saved && (
        <a
          className="text-xs text-blue-400"
          href={`${API_BASE}/risk/${report.id}`}
          target="_blank"
          rel="noreferrer"
        >
          Consultar informe original guardado ↗
        </a>
      )}
      <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-4">
        <h4 className="text-sm font-medium text-amber-200">
          Incertidumbre de la estimación
        </h4>
        <p className="mt-2 text-sm text-slate-300">{report.uncertainty}</p>
        <p className="mt-2 text-xs leading-5 text-slate-400">
          {report.validation.message} Evaluaciones de esta liga, temporada y
          versión: {report.validation.observations}
          {report.demo ? " (ficticias)" : " (reales almacenadas)"}.
        </p>
        {report.validation.brier_score !== null && (
          <p className="mt-2 text-xs text-slate-400">
            Brier 1X2: {report.validation.brier_score.toFixed(4)} · Log loss:{" "}
            {report.validation.log_loss?.toFixed(4)}. Métricas descriptivas; no
            validan este mercado por sí solas.
          </p>
        )}
      </div>
      <details className="mt-4 text-sm" open>
        <summary className="cursor-pointer font-medium">
          Evidencia y fundamento
        </summary>
        <p className="mt-3 text-xs text-slate-400">{e.scope}</p>
        <p className="mt-2 text-xs leading-5 text-slate-300">
          {e.league_games} partidos de liga · {e.home_at_home} del local en casa
          · {e.away_at_away} del visitante fuera.
        </p>
        <p className="mt-2 text-xs leading-5 text-slate-400">
          Historial:{" "}
          {e.first_event_at ? formatDate(e.first_event_at) : "sin fecha"} —{" "}
          {e.last_event_at ? formatDate(e.last_event_at) : "sin fecha"}.
          Antigüedad del último encuentro:{" "}
          {e.age_days === null ? "desconocida" : `${e.age_days} días`}.
          Observación más reciente:{" "}
          {e.latest_observed_at
            ? formatDate(e.latest_observed_at)
            : "no disponible"}
          .
        </p>
        <p className="mt-2 text-xs text-slate-400">
          Cobertura del snapshot:{" "}
          {Object.keys(e.coverage).length
            ? "registrada; los datos opcionales no ajustan el cálculo"
            : "sin verificar"}
          .
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <h4 className="text-xs font-medium">Observaciones a favor</h4>
            {report.observed_for.length ? (
              report.observed_for.map((s) => (
                <p key={s} className="mt-2 text-xs leading-5 text-slate-400">
                  {s}
                </p>
              ))
            ) : (
              <p className="mt-2 text-xs text-slate-400">
                Sin evidencia suficiente.
              </p>
            )}
          </div>
          <div>
            <h4 className="text-xs font-medium">Observaciones en contra</h4>
            {report.observed_against.length ? (
              report.observed_against.map((s) => (
                <p key={s} className="mt-2 text-xs leading-5 text-slate-400">
                  {s}
                </p>
              ))
            ) : (
              <p className="mt-2 text-xs text-slate-400">
                Sin evidencia suficiente.
              </p>
            )}
          </div>
        </div>
      </details>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-medium">
          Limitaciones y trazabilidad
        </summary>
        <ul className="mt-3 list-disc space-y-2 pl-4 text-xs leading-5 text-slate-400">
          {report.limitations.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <p className="mt-4 break-all text-xs text-slate-500">
          Método de riesgo {report.risk_version} · {report.model}{" "}
          {report.model_version} · Snapshot{" "}
          {report.prediction_id || "no publicado"} ·{" "}
          {report.prediction_created_at
            ? formatDate(report.prediction_created_at)
            : "sin fecha"}
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Consulta: {formatDate(report.assessed_at)}
        </p>
        {report.sources.map((s) => (
          <p className="mt-2 break-all text-xs text-slate-400" key={s.id}>
            {s.url ? (
              <a
                href={s.url}
                target="_blank"
                rel="noreferrer"
                className="text-blue-400"
              >
                {s.name} ↗
              </a>
            ) : (
              s.name
            )}{" "}
            · {s.id} · {formatDate(s.updated_at)}
          </p>
        ))}
      </details>
    </Card>
  );
}
