"use client";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { formatDate } from "@/lib/utils";
import { aiStatusSchema, providerStatusSchema } from "@/types/refresh";
import { Card } from "@/components/ui/card";

const enabled = (message: string) => !message.includes("no está activado");

/** Compact daily Gemini quota in the header; hidden while Gemini is disabled. */
export function AIQuotaBadge() {
  const { data } = useApi("/ai/status", aiStatusSchema);
  if (!data || (!data.available && !enabled(data.message))) return null;
  const left = Math.max(data.requests_limit - data.requests_used, 0);
  const level =
    !data.available || left === 0
      ? "empty"
      : left / data.requests_limit < 0.34
        ? "low"
        : "ok";
  return (
    <Link
      href="/configuracion"
      className={`ai-quota ${level}`}
      title={`${data.message} · ${data.requests_used}/${data.requests_limit} solicitudes hoy · se reinicia ${formatDate(data.resets_at)}`}
    >
      <Sparkles size={13} aria-hidden="true" />
      <span className="sr-only">Cupo de IA de hoy: </span>
      IA {data.requests_used}/{data.requests_limit}
    </Link>
  );
}

function Meter({ used, limit }: { used: number; limit: number }) {
  const ratio = limit ? Math.min(used / limit, 1) : 0;
  return (
    <div
      className="quota-meter"
      role="meter"
      aria-valuemin={0}
      aria-valuemax={limit}
      aria-valuenow={used}
    >
      <span style={{ width: `${ratio * 100}%` }} />
    </div>
  );
}

/** Settings card: status and usage of the optional external services. */
export function ExternalServicesCard() {
  const ai = useApi("/ai/status", aiStatusSchema);
  const data = useApi("/providers/football-data", providerStatusSchema);
  return (
    <Card className="p-6" data-testid="external-services">
      <h2 className="mb-4 flex items-center gap-2 font-semibold">
        <Sparkles size={18} className="text-primary" />
        Servicios gratuitos opcionales
      </h2>
      <div className="space-y-5 text-sm">
        <section>
          <div className="flex items-center justify-between gap-3">
            <strong>Gemini · {ai.data?.model ?? "…"}</strong>
            <span className="text-xs text-muted">
              {ai.data?.available ? "Activo" : "Inactivo"}
            </span>
          </div>
          {ai.data && (
            <>
              <p className="mt-1 text-xs leading-6 text-muted">
                {ai.data.message}. Hoy {ai.data.requests_used}/
                {ai.data.requests_limit} solicitudes y{" "}
                {ai.data.tokens_used.toLocaleString("es-EC")}/
                {ai.data.tokens_limit.toLocaleString("es-EC")} tokens · máx.{" "}
                {ai.data.requests_per_minute}/min · se reinicia{" "}
                {formatDate(ai.data.resets_at)}.
              </p>
              <Meter
                used={ai.data.requests_used}
                limit={ai.data.requests_limit}
              />
            </>
          )}
          <p className="mt-2 text-[11px] leading-5 text-muted">
            En el plan gratuito Google puede usar lo enviado para mejorar sus
            productos; SportBot solo envía datos deportivos públicos.
          </p>
        </section>
        <section>
          <div className="flex items-center justify-between gap-3">
            <strong>football-data.org</strong>
            <span className="text-xs text-muted">
              {data.data?.available ? "Activo" : "Inactivo"}
            </span>
          </div>
          {data.data && (
            <>
              <p className="mt-1 text-xs leading-6 text-muted">
                {data.data.message}. {data.data.linked_teams} equipos vinculados
                · hoy {data.data.used_today}/{data.data.daily_budget}{" "}
                solicitudes · caché {data.data.cache_hours} h.
              </p>
              <Meter
                used={data.data.used_today}
                limit={data.data.daily_budget}
              />
            </>
          )}
        </section>
      </div>
    </Card>
  );
}
