"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeftRight,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  FlaskConical,
  History,
  LayoutDashboard,
  Layers3,
  Menu,
  MessageSquare,
  Settings2,
  ShieldCheck,
  Trophy,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AIQuotaBadge } from "@/components/ai-quota";
import { useApi } from "@/hooks/use-api";
import { useCompactPreference } from "@/hooks/use-preferences";
import { healthSchema } from "@/types/domain";

const primaryLinks = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/enfrentamientos", label: "Analizar equipos", icon: ArrowLeftRight },
  { href: "/competiciones", label: "Competiciones", icon: Trophy },
  { href: "/asistente", label: "Asistente", icon: MessageSquare },
  { href: "/historial", label: "Historial", icon: History },
];
// Complementary modules with an experimental model: reachable, but kept apart
// from the core sports analysis in the navigation.
const experimentalLinks = [
  { href: "/analisis", label: "Análisis de riesgo", icon: ChartNoAxesCombined },
  { href: "/combinadas", label: "Combinadas", icon: Layers3 },
];
const links = [...primaryLinks, ...experimentalLinks];

export function Shell({ children }: { children: React.ReactNode }) {
  const [compact] = useCompactPreference();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const experimental = useRef<HTMLDetailsElement>(null);
  const health = useApi("/health", healthSchema);
  const current = links.find(
    (l) =>
      l.href === pathname ||
      (l.href !== "/" && pathname.startsWith(`${l.href}/`)),
  );
  const title =
    current?.label ||
    (pathname === "/configuracion" ? "Configuración" : "Análisis de partido");
  useEffect(() => {
    document.documentElement.dataset.compact = String(compact);
  }, [compact]);
  useEffect(() => {
    function closeGroup(event: MouseEvent | KeyboardEvent) {
      const group = experimental.current;
      if (!group?.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape") return;
        group.open = false;
        group.querySelector("summary")?.focus();
      } else if (!group.contains(event.target as Node)) group.open = false;
    }
    document.addEventListener("click", closeGroup);
    document.addEventListener("keydown", closeGroup);
    return () => {
      document.removeEventListener("click", closeGroup);
      document.removeEventListener("keydown", closeGroup);
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);
  const connection = !health.data
    ? "Conectando API"
    : health.data.demo
      ? "Datos demo"
      : health.data.data.stored_games > 0
        ? "Datos reales almacenados"
        : !health.data.external_services_enabled
          ? "Perfil local · historial pendiente"
          : "Acceso externo sin verificar";
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Saltar al contenido
      </a>
      <header className="site-header">
        <div className="topbar">
          <Link
            href="/"
            className="brand"
            aria-label="SportBot · Inicio"
            onClick={() => setOpen(false)}
          >
            <Image
              src="/brand-symbol.svg"
              width={50}
              height={50}
              alt=""
              priority
            />
            <span className="brand-wordmark">
              Sport<span>Bot</span>
              <small>EL JUEGO, EN PERSPECTIVA</small>
            </span>
          </Link>
          <div className="header-context">
            <span>Tu espacio de observación</span>
            <ChevronRight size={13} />
            <strong>{title}</strong>
          </div>
          <div className="header-actions">
            <AIQuotaBadge />
            <Link href="/configuracion" className="connection-status">
              <span className={cn("connection-dot", health.data && "ready")} />
              {connection}
            </Link>
            <Link
              href="/configuracion"
              className="settings-link"
              aria-label="Configuración"
              aria-current={pathname === "/configuracion" ? "page" : undefined}
            >
              <Settings2 size={19} />
            </Link>
            <button
              ref={toggle}
              className="mobile-menu"
              aria-label={open ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={open}
              aria-controls="main-navigation"
              onClick={() => setOpen(!open)}
            >
              {open ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>
        <div
          className={cn("navigation-bar", open && "open")}
          id="main-navigation"
        >
          <nav aria-label="Navegación principal">
            {primaryLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={cn("nav-link", current?.href === l.href && "active")}
                aria-current={current?.href === l.href ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                <l.icon size={16} />
                {l.label}
                {l.href === "/asistente" && (
                  <span className="ai-tag" aria-hidden="true">
                    {health.data?.assistant.mode === "local" ? "Local" : "IA"}
                  </span>
                )}
              </Link>
            ))}
            <details className="nav-group" ref={experimental}>
              <summary
                className={cn(
                  "nav-link",
                  experimentalLinks.some((l) => l.href === current?.href) &&
                    "active",
                )}
              >
                <FlaskConical size={16} />
                Experimental
                <ChevronDown size={14} className="nav-group-chevron" />
              </summary>
              <div className="nav-group-panel">
                <p>Modelo experimental · validación insuficiente</p>
                {experimentalLinks.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    className={cn(
                      "nav-link",
                      current?.href === l.href && "active",
                    )}
                    aria-current={current?.href === l.href ? "page" : undefined}
                    onClick={() => {
                      setOpen(false);
                      if (experimental.current)
                        experimental.current.open = false;
                    }}
                  >
                    <l.icon size={16} />
                    {l.label}
                  </Link>
                ))}
              </div>
            </details>
          </nav>
        </div>
      </header>
      <div className="main-shell">
        <main className="content" id="main-content" tabIndex={-1}>
          {health.data &&
            !health.data.demo &&
            (pathname === "/" || health.data.data.stored_games === 0) && (
              <div role="status" className="data-notice">
                <ShieldCheck size={17} />
                <p>
                  {health.data.data.message}
                  {health.data.external_services_enabled && (
                    <span>
                      Configuración API: liga {health.data.data.league} ·
                      temporada {health.data.data.season}.
                    </span>
                  )}
                </p>
                <Link href="/configuracion">
                  Ver fuentes <ChevronRight size={13} />
                </Link>
              </div>
            )}
          {children}
        </main>
        <footer className="app-footer">
          <span>
            <Image src="/brand-symbol.svg" width={24} height={24} alt="" />
            SportBot <span className="footer-separator">/</span> Datos.
            Contexto. Criterio.
          </span>
          <span>Espacio local · America/Guayaquil · UTC−5</span>
        </footer>
      </div>
    </div>
  );
}
