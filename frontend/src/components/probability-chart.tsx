"use client";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Cell,
} from "recharts";
import type { Prediction } from "@/types/domain";
export function ProbabilityChart({ prediction }: { prediction: Prediction }) {
  const data = prediction.markets
    .filter((m) => ["home", "draw", "away"].includes(m.code))
    .map((m) => ({
      name: { home: "Local", draw: "Empate", away: "Visitante" }[m.code],
      probability: Math.round(m.probability * 1000) / 10,
    }));
  return (
    <div
      className="h-60 w-full min-w-0 overflow-hidden"
      role="img"
      aria-label={data.map((d) => `${d.name}: ${d.probability}%`).join(", ")}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 20, right: 10, left: -20, bottom: 0 }}
        >
          <CartesianGrid
            vertical={false}
            stroke="var(--chart-grid)"
            strokeDasharray="3 5"
          />
          <XAxis
            dataKey="name"
            tick={{ fill: "var(--chart-label)", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fill: "var(--chart-label)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            unit="%"
          />
          <Tooltip
            cursor={{ fill: "var(--surface-muted)" }}
            contentStyle={{
              background: "var(--surface-solid)",
              color: "var(--foreground)",
              border: "1px solid var(--border)",
              borderRadius: 8,
            }}
            formatter={(v) => [`${v}%`, "Probabilidad"]}
          />
          <Bar
            dataKey="probability"
            radius={[6, 6, 0, 0]}
            maxBarSize={65}
            isAnimationActive={false}
          >
            {data.map((_, i) => (
              <Cell
                key={i}
                fill={["var(--chart-blue)", "var(--chart-label)", "var(--magenta)"][i]}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
