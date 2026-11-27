"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import { savedMatchupsSchema, type SavedMatchup } from "@/types/matchup";

const KEY = "sportbot.saved-matchups.v1";
const EVENT = "sportbot-saved-matchups";
function snapshot() {
  try {
    return window.localStorage.getItem(KEY) ?? "[]";
  } catch {
    return "null";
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
const same = (a: SavedMatchup, b: SavedMatchup) =>
  a.demo === b.demo &&
  a.selection.home_team === b.selection.home_team &&
  a.selection.away_team === b.selection.away_team;
function decode(raw: string) {
  try {
    return savedMatchupsSchema.safeParse(JSON.parse(raw));
  } catch {
    return null;
  }
}
export function useSavedMatchups() {
  const raw = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const parsed = useMemo(() => decode(raw), [raw]);
  const [error, setError] = useState<string | null>(null);
  function update(item: SavedMatchup, remove: boolean) {
    try {
      // Read the latest value before a synchronous write, including changes in other tabs.
      const current = decode(snapshot());
      if (!current?.success)
        throw new Error(
          "No se pudieron leer los favoritos locales; se conserva su contenido original.",
        );
      const next = current.data.filter((s) => !same(s, item));
      if (!remove) next.unshift(item);
      if (next.length > 20)
        throw new Error(
          "Puedes guardar hasta 20 parejas. Retira una antes de añadir otra.",
        );
      window.localStorage.setItem(
        KEY,
        JSON.stringify(savedMatchupsSchema.parse(next)),
      );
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
  return {
    items: parsed?.success ? parsed.data : [],
    update,
    error:
      error ??
      (!parsed?.success
        ? "No se pudieron leer los favoritos locales; se conserva su contenido original."
        : null),
  };
}
