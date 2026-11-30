"use client";
import { useState } from "react";
import { z } from "zod";
import {
  CheckCircle2,
  Database,
  KeyRound,
  Server,
  ShieldCheck,
} from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useCompactPreference } from "@/hooks/use-preferences";
import { healthSchema } from "@/types/domain";
import { API_BASE } from "@/services/api";
import { formatDate } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { ExternalServicesCard } from "@/components/ai-quota";
import { Button } from "@/components/ui/button";
import { ErrorState, Loading } from "@/components/states";
const syncSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      kind: z.string(),
      status: z.string(),
      started_at: z.string(),
      processed: z.number(),
      error: z.string().nullable(),
    }),
  ),
  demo: z.boolean(),
});
export function Settings() {
  const health = useApi("/health", healthSchema);
  const sync = useApi("/sync/status", syncSchema);
  const [storedCompact, saveCompact] = useCompactPreference();
  const [draftCompact, setCompact] = useState<boolean | null>(null);
  const compact = draftCompact ?? storedCompact;
  const [saved, setSaved] = useState(false);
  function save() {
    saveCompact(compact);
    setSaved(true);
  }
  if (health.loading) return <Loading />;
  if (health.error || !health.data)
    return (
      <ErrorState
        message={health.error || "Sin conexión"}
        retry={health.reload}
      />
    );
  const h = health.data;
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="section-eyebrow mb-2 text-primary">
            TU ESPACIO DE TRABAJO
          </div>
          <h1>Configuración</h1>
          <p>
            Estado de las conexiones, preferencias y procesos de actualización.
          </p>
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="mb-5 flex items-center gap-2 font-semibold">
            <Server size={18} className="text-primary" />
            Estado del sistema
          </h2>
          <div className="coverage-line">
            <span>API FastAPI</span>
            <strong className="flex items-center gap-1 text-success">
              <CheckCircle2 size={13} />
              Conectada
            </strong>
          </div>
          <div className="coverage-line">
            <span>Dirección</span>
            <strong className="break-all text-xs">{API_BASE}</strong>
          </div>
          <div className="coverage-line">
            <span>Servicios externos</span>
            <strong>
              {h.external_services_enabled
                ? "Habilitados explícitamente"
                : "Desactivados · perfil local"}
            </strong>
          </div>
          <div className="coverage-line">
            <span>Asistente</span>
            <strong>
              {h.assistant.mode === "local"
                ? "Consultas guiadas locales · sin claves"
                : h.assistant.mode === "disabled"
                  ? "Desactivado"
                  : "OpenAI · servicio externo"}
            </strong>
          </div>
          <div className="coverage-line">
            <span>Fútbol</span>
            <strong>
              {h.demo
                ? "Proveedor demo · Ficticio"
                : !h.external_services_enabled
                  ? "Historial almacenado · sin conexión externa"
                  : h.providers.football === "not_configured"
                    ? "Configuración pendiente"
                    : "API-Football · acceso sin verificar"}
            </strong>
          </div>
          <p className="mt-4 text-xs leading-5 text-muted">
            {h.data.message} {h.data.stored_games} encuentros almacenados en
            este modo. Configuración API: liga {h.data.league} · temporada{" "}
            {h.data.season}.
          </p>
          <div className="coverage-line">
            <span>Persistencia</span>
            <strong>{h.storage}</strong>
          </div>
          <div className="coverage-line">
            <span>OpenAI</span>
            <strong>
              {!h.external_services_enabled || h.assistant.mode !== "openai"
                ? "Desactivado · opcional"
                : h.providers.openai === "configured"
                  ? "Configurado · acceso sin verificar"
                  : "Pendiente de configuración"}
            </strong>
          </div>
          <div className="coverage-line">
            <span>NBA</span>
            <strong>Próximamente</strong>
          </div>
          <p className="mt-4 text-xs text-muted">
            Comprobado {formatDate(h.server_time)}. El estado configurado no
            valida credenciales ni cuota externa.
          </p>
        </Card>
        <Card className="p-6">
          <h2 className="mb-5 font-semibold">Preferencias de visualización</h2>
          <label className="mb-2 block text-sm" htmlFor="timezone">
            Zona horaria de las jornadas
          </label>
          <select
            id="timezone"
            value={h.timezone}
            disabled
            className="native-select w-full"
          >
            <option value={h.timezone}>{h.timezone}</option>
          </select>
          <p className="mt-2 text-xs text-muted">
            Se configura con APP_TIMEZONE en el backend. Esta interfaz está
            preparada inicialmente para America/Guayaquil.
          </p>
          <label className="my-6 flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={compact}
              onChange={(e) => {
                setCompact(e.target.checked);
                setSaved(false);
              }}
            />
            Tarjetas de partidos compactas
          </label>
          <Button onClick={save}>Guardar preferencia</Button>
          {saved && (
            <span role="status" className="ml-3 text-xs text-success">
              Guardada en este navegador
            </span>
          )}
        </Card>
        <Card className="p-6">
          <h2 className="mb-4 flex items-center gap-2 font-semibold">
            <KeyRound size={18} className="text-primary" />
            Operación local sin servicios de pago
          </h2>
          <p className="text-sm leading-7 text-muted">
            SQLite, historial gratuito y cálculos estadísticos se ejecutan en tu
            computadora. El explorador, las comparaciones, los informes locales
            y la exportación funcionan sin claves. Los análisis guardados se
            conservan en este navegador y pueden exportarse para respaldarlos.
          </p>
          <p className="mt-4 text-xs leading-6 text-muted">
            El perfil predeterminado desactiva los servicios externos. Los datos
            almacenados no garantizan calendario actualizado. Consulta README.md
            para iniciar ambos servicios en loopback e importar el historial
            incluido.
          </p>
        </Card>
        <Card className="p-6">
          <h2 className="mb-4 flex items-center gap-2 font-semibold">
            <ShieldCheck size={18} className="text-primary" />
            Acceso local
          </h2>
          <p className="text-sm leading-7 text-muted">
            Esta versión acepta conexiones de loopback. El modo producción está
            bloqueado hasta integrar autenticación, autorización y cuotas por
            usuario. Las rutas administrativas requieren un token del backend.
          </p>
          <p className="mt-4 text-xs text-muted">
            Las predicciones conservan su cálculo original. Las evaluaciones se
            almacenan por separado.
          </p>
        </Card>
        <ExternalServicesCard />
      </div>
      <Card className="mt-5 overflow-hidden">
        <h2 className="flex items-center gap-2 p-5 font-semibold">
          <Database size={18} className="text-primary" />
          Últimas sincronizaciones
        </h2>
        {sync.error ? (
          <ErrorState message={sync.error} retry={sync.reload} />
        ) : sync.data?.items.length ? (
          <div className="overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th>Proceso</th>
                  <th>Inicio UTC</th>
                  <th>Registros</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {sync.data.items.map((r) => (
                  <tr key={r.id}>
                    <td>{r.kind}</td>
                    <td>{r.started_at}</td>
                    <td>{r.processed}</td>
                    <td>
                      {r.status}
                      {r.error && <small>{r.error}</small>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-5 text-sm text-muted">
            Sin trabajos manuales registrados. La inicialización demo se ejecuta
            al arrancar.
          </p>
        )}
      </Card>
    </>
  );
}
