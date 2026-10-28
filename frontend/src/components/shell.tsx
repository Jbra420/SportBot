"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  ChartNoAxesCombined,
  ChevronRight,
  Command,
  History,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Settings2,
  ShieldCheck,
  Trophy,
  X,
  Layers3,
  ArrowLeftRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useApi } from "@/hooks/use-api";
import { useCompactPreference } from "@/hooks/use-preferences";
import { healthSchema } from "@/types/domain";
const links = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/enfrentamientos", label: "Analizar equipos", icon: ArrowLeftRight },
  { href: "/competiciones", label: "Competiciones", icon: Trophy },
  { href: "/analisis", label: "Análisis de riesgo", icon: ChartNoAxesCombined },
  { href: "/combinadas", label: "Combinadas", icon: Layers3 },
  { href: "/asistente", label: "Asistente", icon: MessageSquare },
  { href: "/historial", label: "Historial", icon: History },
];
export function Shell({ children }: { children: React.ReactNode }) {
  const [compact] = useCompactPreference();
  useEffect(() => {
    document.documentElement.dataset.compact = String(compact);
  }, [compact]);
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const health = useApi("/health", healthSchema);
  const currentLink = links.find(
    (l) =>
      l.href === pathname ||
      (l.href !== "/" && pathname.startsWith(`${l.href}/`)),
  );
  const title =
    currentLink?.label ||
    (pathname === "/configuracion" ? "Configuración" : "Análisis de partido");
  return (
    <div className="app-shell">
      <aside className={cn("sidebar", open && "open")}>
        <Link href="/" className="brand" onClick={() => setOpen(false)}>
          <span className="brand-mark">
            <Activity size={24} />
          </span>
          Sport<span>Bot</span>
          <span className="brand-dot" />
        </Link>
        <button
          className="mobile-close"
          aria-label="Cerrar menú"
          onClick={() => setOpen(false)}
        >
          <X />
        </button>
        <div className="workspace-label">ESPACIO DE ANÁLISIS</div>
        <nav aria-label="Navegación principal">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className={cn(
                "nav-link",
                currentLink?.href === l.href && "active",
              )}
            >
              <l.icon size={18} />
              {l.label}
              {l.href === "/asistente" ? (
                <span className="ai-tag" aria-hidden="true">
                  {health.data?.assistant.mode === "local" ? "Local" : "IA"}
                </span>
              ) : currentLink?.href === l.href ? (
                <ChevronRight className="ml-auto" size={14} />
              ) : null}
            </Link>
          ))}
        </nav>
        <div className="sidebar-separator" />
        <div className="workspace-label">DEPORTES</div>
        <Link href="/" className="sport-link">
          <span>⚽</span>Fútbol
          <span className="live-dot" />
        </Link>
        <Link href="/?sport=basketball" className="sport-link">
          <span>🏀</span>NBA<span className="soon-tag">Pronto</span>
        </Link>
        <div className="sidebar-bottom">
          <div className="method-card">
            <ShieldCheck size={21} className="text-blue-400" />
            <strong>Datos. Contexto. Criterio.</strong>
            <p>Probabilidades explicables, sin promesas de resultados.</p>
            <Link href="/configuracion">
              Conoce tus fuentes <ArrowUpRight size={13} />
            </Link>
          </div>
          <Link
            href="/configuracion"
            className={cn(
              "nav-link",
              pathname === "/configuracion" && "active",
            )}
          >
            <Settings2 size={18} />
            Configuración
          </Link>
          <div className="profile">
            <span className="avatar">SB</span>
            <div>
              <strong>Espacio local</strong>
              <small>SportBot v0.1</small>
            </div>
            <span className="local-tag">LOCAL</span>
          </div>
        </div>
      </aside>
      {open && (
        <button
          className="sidebar-backdrop"
          aria-label="Cerrar navegación"
          onClick={() => setOpen(false)}
        />
      )}
      <div className="main-shell">
        <header className="topbar">
          <div className="flex items-center gap-3">
            <button
              className="mobile-menu"
              onClick={() => setOpen(true)}
              aria-label="Abrir menú"
            >
              <Menu size={21} />
            </button>
            <span className="text-slate-500">Workspace</span>
            <ChevronRight size={13} className="text-slate-600" />
            <span>{title}</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/configuracion" className="connection-status">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  health.data ? "bg-emerald-400" : "bg-amber-400",
                )}
              />
              {health.data
                ? health.data.demo
                  ? "Datos demo"
                  : health.data.data.stored_games > 0
                    ? "Datos reales almacenados"
                    : !health.data.external_services_enabled
                      ? "Perfil local · historial pendiente"
                      : health.data.providers.football === "not_configured"
                        ? "Datos reales pendientes"
                        : "Acceso externo sin verificar"
                : "Conectando API"}
            </Link>
            <span className="topbar-divider" />
            <span className="keyboard-tag">
              <Command size={12} /> SportBot
            </span>
            <span className="avatar small">SB</span>
          </div>
        </header>
        <main className="content">
          {health.data && !health.data.demo && (
            <div
              role="status"
              className="mb-5 rounded-lg border border-blue-500/20 bg-blue-500/5 p-4 text-sm leading-6 text-slate-300"
            >
              {health.data.data.message} Configuración API: liga{" "}
              {health.data.data.league} · temporada {health.data.data.season}.
            </div>
          )}
          {children}
        </main>
        <footer className="app-footer">
          <span>
            SportBot <span className="text-slate-600">/</span> Inteligencia
            deportiva con contexto
          </span>
          <span>America/Guayaquil · UTC−5</span>
        </footer>
      </div>
    </div>
  );
}
