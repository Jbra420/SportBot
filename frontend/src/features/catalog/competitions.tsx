"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Trophy } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { competitionPageSchema } from "@/types/domain";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DemoNotice,
  EmptyState,
  ErrorState,
  Loading,
} from "@/components/states";
export function Competitions() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const competitions = useApi(
    `/competitions?page=${page}&page_size=50&search=${encodeURIComponent(search)}`,
    competitionPageSchema,
  );
  const rows = competitions.data?.items || [];
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="section-eyebrow mb-2 text-blue-400">
            CATÁLOGO DEPORTIVO
          </div>
          <h1>Competiciones</h1>
          <p>Cobertura disponible por liga y temporada sincronizada.</p>
        </div>
        <Input
          className="max-w-72"
          placeholder="Buscar liga o país…"
          aria-label="Buscar competición"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      </div>
      {competitions.data?.demo && <DemoNotice />}
      {competitions.loading ? (
        <Loading />
      ) : competitions.error ? (
        <ErrorState message={competitions.error} retry={competitions.reload} />
      ) : rows.length ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((c) => (
            <Card key={c.id} className="p-6">
              <div className="mb-5 flex items-center justify-between">
                <span className="league-icon">
                  <Trophy size={25} />
                </span>
                <span className="version-tag">{c.season}</span>
              </div>
              <span className="text-xs text-slate-500">
                {c.country} · Fútbol
              </span>
              <h2 className="mt-2 text-lg font-semibold">{c.name}</h2>
              {!!c.coverage.dataset && (
                <p className="mt-2 text-xs text-blue-300">
                  Historial real · OpenFootball CC0 · {c.season}/
                  {String(c.season + 1).slice(-2)}
                </p>
              )}
              <div className="my-5 space-y-2 text-xs text-slate-400">
                {[
                  ["Lesiones", Boolean(c.coverage.injuries)],
                  [
                    "Alineaciones",
                    Boolean(
                      (
                        c.coverage.fixtures as
                          Record<string, unknown> | undefined
                      )?.lineups,
                    ),
                  ],
                  [
                    "Estadísticas",
                    Boolean(
                      (
                        c.coverage.fixtures as
                          Record<string, unknown> | undefined
                      )?.statistics_fixtures,
                    ),
                  ],
                ].map(([label, available]) => (
                  <div className="flex justify-between" key={String(label)}>
                    <span>{label}</span>
                    <span
                      className={
                        available ? "text-emerald-400" : "text-slate-500"
                      }
                    >
                      {available ? "Con cobertura" : "Sin cobertura confirmada"}
                    </span>
                  </div>
                ))}
              </div>
              <Link
                href={`/competiciones/${c.id}`}
                className="flex items-center gap-2 text-sm text-blue-400"
              >
                Analizar competición
                <ArrowUpRight size={14} />
              </Link>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          title="Sin competiciones"
          message="Sincroniza el catálogo o ajusta la búsqueda."
        />
      )}
      <div className="mt-5 flex justify-end gap-2">
        <Button
          variant="outline"
          disabled={page === 1}
          onClick={() => setPage((p) => p - 1)}
        >
          Anterior
        </Button>
        <Button
          variant="outline"
          disabled={page * 50 >= (competitions.data?.total || 0)}
          onClick={() => setPage((p) => p + 1)}
        >
          Siguiente
        </Button>
      </div>
      <Card className="mt-6 flex items-center gap-5 p-6">
        <span className="text-3xl">🏀</span>
        <div>
          <h2 className="font-semibold">NBA · Próximamente</h2>
          <p className="mt-1 text-sm text-slate-400">
            Entidades y adaptador preparados. Sin estimaciones de baloncesto en
            esta versión.
          </p>
        </div>
      </Card>
    </>
  );
}
