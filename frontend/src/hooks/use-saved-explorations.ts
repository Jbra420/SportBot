"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import {
  savedExplorationsSchema,
  type ExplorerReport,
  type SavedExploration,
} from "@/types/explorer";

const KEY = "sportbot.saved-explorations.v1";
const EVENT = "sportbot-saved-explorations";
function snapshot() {
  try {
    return window.localStorage.getItem(KEY) || "[]";
  } catch {
    return "[]";
  }
}
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(EVENT, callback);
  };
}
const serverSnapshot = () => "[]";
export function useSavedExplorations() {
  const raw = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const [error, setError] = useState<string | null>(null);
  const parsed = useMemo(() => {
    try {
      return savedExplorationsSchema.safeParse(JSON.parse(raw));
    } catch {
      return null;
    }
  }, [raw]);
  const items = parsed?.success ? parsed.data : [];
  function write(next: SavedExploration[]) {
    try {
      if (!parsed?.success)
        throw new Error(
          "El archivo local de favoritos tiene un formato incompatible; exporta o revisa el almacenamiento del navegador antes de sustituirlo.",
        );
      const encoded = JSON.stringify(savedExplorationsSchema.parse(next));
      if (encoded.length > 2_000_000)
        throw new Error(
          "Los favoritos superan el límite local. Exporta y retira alguno antes de añadir más.",
        );
      window.localStorage.setItem(KEY, encoded);
      window.dispatchEvent(new Event(EVENT));
      setError(null);
      return true;
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "No se pudo guardar en este navegador.",
      );
      return false;
    }
  }
  function save(report: ExplorerReport) {
    if (items.length >= 20) {
      setError(
        "Puedes conservar hasta 20 análisis. Exporta o retira alguno antes de añadir otro.",
      );
      return false;
    }
    return write([
      { id: crypto.randomUUID(), saved_at: new Date().toISOString(), report },
      ...items,
    ]);
  }
  function remove(id: string) {
    write(items.filter((item) => item.id !== id));
  }
  return {
    items,
    save,
    remove,
    error:
      error ||
      (!parsed?.success
        ? "No se pudieron leer los favoritos locales; el contenido original se conserva."
        : null),
  };
}
