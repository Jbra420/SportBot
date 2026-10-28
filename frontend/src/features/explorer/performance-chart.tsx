import { formatEventDate } from "@/lib/utils";
import type { MetricSample } from "@/types/explorer";

export function PerformanceChart({
  sample,
  threshold,
}: {
  sample: MetricSample;
  threshold: number;
}) {
  if (!sample.points.length)
    return (
      <p className="rounded-lg bg-surface-muted p-5 text-sm text-muted">
        Sin resultados válidos para dibujar esta muestra.
      </p>
    );
  const width = Math.max(620, sample.points.length * 38 + 80),
    height = 270,
    left = 42,
    top = 24,
    base = 220;
  const maximum = Math.ceil(
    Math.max(threshold + 1, ...sample.points.map((p) => p.value)),
  );
  const y = (value: number) => base - (value / maximum) * (base - top);
  const step = (width - left - 20) / sample.points.length;
  return (
    <div className="min-w-0">
      <p className="mb-2 text-xs text-muted">
        Del más antiguo al más reciente. Cada barra abre el partido. En móvil
        puedes desplazar el gráfico.
      </p>
      <div
        className="overflow-x-auto rounded-xl bg-surface-muted"
        tabIndex={0}
        aria-label={`Gráfico de ${sample.team.name}; ${sample.n} resultados`}
      >
        <svg
          role="img"
          aria-label={`${sample.team.name}: ${sample.above_count} de ${sample.n} resultados por encima de ${threshold}`}
          width={width}
          height={height}
          className="block w-full"
          style={{ minWidth: width }}
          viewBox={`0 0 ${width} ${height}`}
        >
          <title>{sample.team.name} · resultados de 90 minutos</title>
          {[0, Math.ceil(maximum / 2), Math.ceil(maximum)].map((v, i) => (
            <g key={i}>
              <line
                x1={left}
                x2={width - 16}
                y1={y(v)}
                y2={y(v)}
                stroke="var(--chart-grid)"
              />
              <text
                x={left - 8}
                y={y(v) + 4}
                textAnchor="end"
                fill="var(--chart-label)"
                fontSize="11"
              >
                {v}
              </text>
            </g>
          ))}
          <line
            x1={left}
            x2={width - 16}
            y1={y(threshold)}
            y2={y(threshold)}
            stroke="var(--chart-line)"
            strokeDasharray="5 4"
          />
          <text
            x={width - 20}
            y={14}
            textAnchor="end"
            fill="var(--chart-line)"
            fontSize="11"
          >
            Umbral {threshold}
          </text>
          {sample.points.map((p, i) => {
            const x = left + step * i + step * 0.2,
              barWidth = step * 0.6;
            return (
              <a
                key={p.game_id}
                href={`/partidos/${p.game_id}`}
                tabIndex={0}
                aria-label={`${formatEventDate(p)}, ${p.opponent.name}, ${p.venue === "home" ? "casa" : "fuera"}: ${p.value}; ${p.above ? "por encima" : "por debajo"} del umbral`}
                className="outline-offset-2 focus:outline focus:outline-2 focus:outline-primary"
              >
                <title>{`${formatEventDate(p)} · ${p.opponent.name} · ${p.venue === "home" ? "Casa" : "Fuera"} · GF ${p.goals_for} / GC ${p.goals_against} · Valor ${p.value}`}</title>
                <rect
                  x={x}
                  y={y(p.value)}
                  width={barWidth}
                  height={Math.max(2, base - y(p.value))}
                  fill={p.above ? "var(--chart-blue)" : "var(--chart-neutral)"}
                  rx="3"
                />
                <text
                  x={x + barWidth / 2}
                  y={y(p.value) - 5}
                  textAnchor="middle"
                  fill="var(--foreground)"
                  fontSize="11"
                >
                  {p.value}
                </text>
                <text
                  x={x + barWidth / 2}
                  y={base + 18}
                  textAnchor="middle"
                  fill="var(--chart-label)"
                  fontSize="10"
                >
                  {i + 1}
                </text>
              </a>
            );
          })}
        </svg>
      </div>
      <p className="mt-2 text-xs text-muted">
        Azul: por encima · gris: por debajo · línea discontinua: umbral
        descriptivo. Los ceros son resultados observados.
      </p>
    </div>
  );
}
