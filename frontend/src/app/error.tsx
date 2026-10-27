"use client";
import { ErrorState } from "@/components/states";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <ErrorState message="No pudimos abrir esta pantalla." retry={reset} />;
}
