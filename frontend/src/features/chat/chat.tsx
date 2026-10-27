"use client";
import { useState } from "react";
import { MessageSquare, Send, Sparkles } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { api } from "@/services/api";
import { chatSchema, healthSchema, type Source } from "@/types/domain";
import { formatDate } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DemoNotice } from "@/components/states";
type Message = {
  role: "user" | "assistant";
  text: string;
  sources?: Source[];
  updated_at?: string;
};
export function Chat() {
  const health = useApi("/health", healthSchema);
  const [messages, setMessages] = useState<Message[]>([]);
  const [thread, setThread] = useState<string>();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const configured = health.data?.providers.openai === "configured";
  async function send(text = input) {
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
        },
      ]);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo completar la consulta",
      );
      setInput(text);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="section-eyebrow mb-2 text-blue-400">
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
      <Card className="chat-panel">
        {!configured && (
          <div className="configuration-notice">
            <Sparkles size={19} />
            <div>
              <strong>Configura OpenAI para empezar</strong>
              <p>
                Añade OPENAI_API_KEY y un OPENAI_MODEL disponible en tu cuenta a
                backend/.env y reinicia el backend. No se ha realizado ninguna
                llamada a OpenAI.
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
                      <strong>Fuentes consultadas por las herramientas</strong>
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
                    <small className="mt-3 block text-[10px] text-slate-500">
                      Respuesta: {formatDate(m.updated_at)}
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
                Consulta los datos del backend, comprende una probabilidad
                <br className="hidden sm:block" /> o compara tus selecciones con
                ayuda del asistente.
              </p>
              <div className="suggestion-grid">
                {[
                  "¿Qué partidos hay hoy?",
                  "Explícame las probabilidades del próximo encuentro",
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
            <p role="status" className="p-5 text-sm text-blue-300">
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
            <p role="alert" className="mb-3 text-sm text-amber-400">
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
                  ? "Pregunta a SportBot…"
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
