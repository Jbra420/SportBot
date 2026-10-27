"use client";
import { useSyncExternalStore } from "react";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("sportbot-preferences", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("sportbot-preferences", callback);
  };
}
const read = () => localStorage.getItem("sportbot-compact") === "true";
const server = () => false;
export function useCompactPreference() {
  const compact = useSyncExternalStore(subscribe, read, server);
  function save(value: boolean) {
    localStorage.setItem("sportbot-compact", String(value));
    window.dispatchEvent(new Event("sportbot-preferences"));
  }
  return [compact, save] as const;
}
