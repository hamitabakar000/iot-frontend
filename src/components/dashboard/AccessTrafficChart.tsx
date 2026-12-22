"use client";

import { useSyncExternalStore } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface ChartPoint {
  dateKey: string;
  label: string;
  accordes: number;
  refuses: number;
}

const emptySubscribe = () => () => {};

export function AccessTrafficChart({ data }: { data: ChartPoint[] }) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!mounted) {
    return (
      <div className="flex h-64 w-full items-end gap-3 rounded-lg bg-slate-50/70 p-4">
        {[55, 72, 48, 84, 92, 76, 60].map((h, i) => (
          <div
            key={i}
            className="flex-1 rounded-t-md bg-slate-200/70"
            style={{ height: `${h}%` }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="h-64 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }} barGap={4}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#64748B", fontSize: 12 }}
            dy={6}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#64748B", fontSize: 12 }}
          />
          <Tooltip
            cursor={{ fill: "#F1F5F9" }}
            contentStyle={{
              backgroundColor: "#FFFFFF",
              borderColor: "#E2E8F0",
              borderRadius: "10px",
              boxShadow: "0 8px 20px rgba(15, 23, 42, 0.08)",
              fontSize: "12px",
            }}
            formatter={(value, name) => [
              `${String(value ?? 0)} passage(s)`,
              name === "accordes" ? "Accordés" : "Refusés",
            ]}
          />
          <Bar
            dataKey="accordes"
            name="accordes"
            fill="#1D4ED8"
            radius={[5, 5, 0, 0]}
            maxBarSize={28}
          />
          <Bar
            dataKey="refuses"
            name="refuses"
            fill="#E11D48"
            radius={[5, 5, 0, 0]}
            maxBarSize={28}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
