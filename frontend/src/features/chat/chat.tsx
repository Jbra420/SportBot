"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { explorerFiltersSchema, type ExplorerFilters } from "@/types/explorer";
import { z } from "zod";
import { MessageSquare, Send, Sparkles } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { api } from "@/services/api";
import { chatSchema, healthSchema, type Source } from "@/types/domain";
import { formatDate } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DemoNotice } from "@/components/states";
import { aiStatusSchema } from "@/types/refresh";
type Message = {
  role: "user" | "assistant";
  text: string;
  sources?: Source[];
  updated_at?: string;
  mode?: "local" | "openai" | "gemini";
};
type LocalQuery = {
  action: "performance";
  competition_id: string;
  filters: ExplorerFilters;
};
export function Chat() {
  const params = useSearchParams();
  const health = useApi("/health", healthSchema);
  const [messages, setMessages] = useState<Message[]>([]);
  const [thread, setThread] = useState<string>();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const configured = health.data?.assistant.available === true;
  const local = health.data?.assistant.mode === "local";
  const gemini = health.data?.assistant.mode === "gemini";
  const aiStatus = useApi(gemini ? "/ai/status" : null, aiStatusSchema);
  const competitionId = z.string().uuid().safeParse(params.get("competition"));
  const context = explorerFiltersSchema.safeParse({
    team: params.get("team"),
    season: params.has("season") ? Number(params.get("season")) : null,
    metric: params.get("metric") ?? undefined,
    sample: params.get("sample") ?? undefined,
    venue: params.get("venue") ?? undefined,
    threshold: params.has("threshold")
      ? Number(params.get("threshold"))
      : undefined,
    compare_team: params.get("compare_team") || null,
    compare_venue: params.get("compare_venue") ?? undefined,
  });
  async function send(text = input, localQuery?: LocalQuery) {
    if (!text.trim() || busy || !configured) return;
    setBusy(true);
    setError(null);
    setInput("");
    setMessages((m) => [...m, { role: "user", text: text.trim() }]);
    try {
      const result = await api("/chat", chatSchema, {
        method: "POST",
        body: JSON.stringify({
          message: text.trim(),
          thread_id: thread || null,
          ...(localQuery ? { local_query: localQuery } : {}),
        }),
      });
      setThread(result.thread_id);
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          text: result.message,
          sources: result.sources,
          updated_at: result.updated_at,
          mode: result.mode,
        },
      ]);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo completar la consulta",
      );
      setInput(text);
    } finally {
      setBusy(false);
      if (gemini) aiStatus.reload();
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="section-eyebrow mb-2 text-primary">
            CONVERSACIONES CON CONTEXTO
          </div>
          <h1>Asistente SportBot</h1>
          <p>
            Pregunta, compara y entiende los datos disponibles en tu espacio.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            setMessages([]);
            setThread(undefined);
            setError(null);
          }}
        >
          Nueva conversación
        </Button>
      </div>
      {health.data?.demo && <DemoNotice />}
      {local && competitionId.success && context.success && (
        <Card className="mb-5 space-y-3 p-5">
          <h2 className="font-semibold">
            Muestra seleccionada en el explorador
          </h2>
          <p className="text-xs leading-5 text-muted">
            El informe se calcula localmente con los filtros seleccionados. Usa
            las observaciones disponibles al momento de consultarlo.
          </p>
          <Button
            disabled={busy}
            onClick={() =>
              send("Explica la muestra que seleccioné en el explorador.", {
                action: "performance",
                competition_id: competitionId.data,
                filters: context.data,
              })
            }
          >
            Generar informe de esta muestra
          </Button>
        </Card>
      )}
      <Card className="chat-panel">
        {local && (
          <div className="configuration-notice">
            <Sparkles size={19} />
            <div>
              <strong>Asistente local · sin APIs externas</strong>
              <p>
                Consultas guiadas, cálculos y plantillas sobre tus datos
                almacenados. No es un modelo generativo. No requiere claves ni
                envía consultas a Internet.
              </p>
            </div>
          </div>
        )}
        {gemini && (
          <div className="configuration-notice">
            <Sparkles size={19} />
            <div>
              <strong>
                Asistente con Gemini · {aiStatus.data?.model ?? "…"}
              </strong>
              <p>
                Responde en lenguaje natural consultando solo tus datos
                almacenados. Cada pregunta suele usar 2 solicitudes
                {aiStatus.data
                  ? ` (hoy ${aiStatus.data.requests_used}/${aiStatus.data.requests_limit})`
                  : ""}
                . Si se agota el cupo, responde el asistente local. No
                pronostica ni da consejos de apuestas.
              </p>
            </div>
          </div>
        )}
        {health.data && !configured && (
          <div className="configuration-notice">
            <Sparkles size={19} />
            <div>
              <strong>
                Asistente desactivado o pendiente de configuración
              </strong>
              <p>
                El perfil local puede habilitar consultas guiadas sin claves.
                Consulta el estado en Configuración.
              </p>
            </div>
          </div>
        )}
        <div className="chat-messages" aria-live="polite">
          {messages.length ? (
            messages.map((m, i) => (
              <div className={`chat-message ${m.role}`} key={i}>
                <span className="chat-avatar">
                  {m.role === "assistant" ? <Sparkles size={17} /> : "Tú"}
                </span>
                <div>
                  <p className="whitespace-pre-wrap text-sm leading-7">
                    {m.text}
                  </p>
                  {m.sources && m.sources.length > 0 && (
                    <div className="chat-sources">
                      <strong>Fuentes de los datos consultados</strong>
                      {m.sources.map((s) => (
                        <div key={s.id}>
                          {s.url ? (
                            <a href={s.url} target="_blank" rel="noreferrer">
                              {s.name} ↗
                            </a>
                          ) : (
                            <span>{s.name}</span>
                          )}
                          <small>
                            {s.id} · {formatDate(s.updated_at)}
                            {s.demo ? " · Ficticio" : ""}
                          </small>
                        </div>
                      ))}
                    </div>
                  )}
                  {m.updated_at && (
                    <small className="mt-3 block text-[10px] text-muted">
                      {m.mode === "local"
                        ? "Informe local"
                        : m.mode === "gemini"
                          ? "Respuesta Gemini · generada por IA"
                          : "Respuesta OpenAI"}
                      : {formatDate(m.updated_at)}
                    </small>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="chat-welcome">
              <span className="welcome-icon">
                <MessageSquare size={30} />
              </span>
              <h2>El contexto hace la diferencia.</h2>
              <p>
                Consulta el catálogo, su cobertura y el método de análisis.
                <br className="hidden sm:block" />
                Desde el explorador puedes solicitar un informe de tu muestra.
              </p>
              <div className="suggestion-grid">
                {[
                  ...(gemini
                    ? ["Compara la forma reciente de Liverpool y Arsenal"]
                    : []),
                  "¿Qué partidos hay hoy?",
                  "¿Qué competiciones hay?",
                  "¿Qué fuentes y cobertura tienen los datos?",
                  "¿En qué se diferencian riesgo e incertidumbre?",
                ].map((s) => (
                  <button
                    key={s}
                    disabled={!configured || busy}
                    onClick={() => send(s)}
                  >
                    {s}
                    <span>↗</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {busy && (
            <p role="status" className="p-5 text-sm text-primary">
              Consultando herramientas del sistema…
            </p>
          )}
        </div>
        <form
          className="chat-composer"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          {error && (
            <p role="alert" className="mb-3 text-sm text-warning">
              {error}
            </p>
          )}
          <div className="flex gap-3">
            <label htmlFor="chat-input" className="sr-only">
              Tu mensaje
            </label>
            <textarea
              id="chat-input"
              placeholder={
                configured
                  ? local
                    ? "Escribe una de las consultas guiadas…"
                    : "Pregunta a SportBot…"
                  : "Asistente pendiente de configuración"
              }
              maxLength={2000}
              rows={2}
              value={input}
              disabled={!configured || busy}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            <Button
              size="icon"
              type="submit"
              disabled={!configured || busy || !input.trim()}
              aria-label="Enviar mensaje"
            >
              <Send size={17} />
            </Button>
          </div>
          <p>
            Solo datos de las herramientas conectadas · Las estimaciones no
            garantizan resultados.
          </p>
        </form>
      </Card>
    </>
  );
}
