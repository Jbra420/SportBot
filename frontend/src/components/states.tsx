import { AlertCircle, Inbox, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
export function Loading() {
  return (
    <div role="status" aria-label="Cargando datos" className="space-y-4">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="h-28 animate-pulse rounded-xl bg-slate-800/60"
        />
      ))}
    </div>
  );
}
export function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <Card className="p-8 text-center" role="alert">
      <AlertCircle className="mx-auto mb-3 text-amber-400" />
      <p className="mb-4 text-slate-300">{message}</p>
      {retry && (
        <Button variant="outline" onClick={retry}>
          <RefreshCw size={15} />
          Reintentar
        </Button>
      )}
    </Card>
  );
}
export function EmptyState({
  title = "No hay partidos",
  message = "Prueba otra fecha o ajusta los filtros.",
}: {
  title?: string;
  message?: string;
}) {
  return (
    <div className="p-10 text-center">
      <Inbox className="mx-auto mb-3 text-slate-500" />
      <h3 className="font-medium">{title}</h3>
      <p className="mt-2 text-sm text-slate-400">{message}</p>
    </div>
  );
}
export function DemoNotice() {
  return (
    <div className="demo-notice">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
      <span>
        <strong>Modo demo.</strong> Equipos, resultados e historial son
        ficticios. Los porcentajes se calculan sobre estos datos.
      </span>
    </div>
  );
}
