// src/components/widgets/ScoreChart.tsx
import React, { useEffect, useMemo, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";

type ApiRow = {
  userId?: number;
  username?: string;
  date?: string;   // YYYY-MM-DD
  value?: unknown; // per-game score
};

type ScoreDataPoint = {
  date: string;
  [player: string]: string | number;
};

const COLORS = ["#8ab4ff", "#7ee787", "#f9e2af", "#ff7b72", "#c3a6ff"];

const isValidDate = (s: unknown) =>
  typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);

const toNumber = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

export default function ScoreChart() {
  const [rows, setRows] = useState<ApiRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cumulative, setCumulative] = useState(false);

  useEffect(() => {
    const ac = new AbortController();
    (async () => {
      try {
        setError(null);
        const res = await fetch("/api/leaderboard/game-points", { signal: ac.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const items = Array.isArray(json?.items) ? (json.items as ApiRow[]) : [];
        setRows(items);
      } catch (e: any) {
        if (e?.name !== "AbortError") setError(e?.message ?? "Kon data niet laden");
      }
    })();
    return () => ac.abort();
  }, []);

  const base = useMemo(() => {
    if (!rows || rows.length === 0) {
      return { data: [] as ScoreDataPoint[], playerNames: [] as string[], warn: null as string | null };
    }

    const byDate = new Map<string, ScoreDataPoint>();
    const players = new Set<string>();

    for (const r of rows) {
      if (!isValidDate(r.date)) continue;
      const val = toNumber(r.value);
      if (val === null) continue;

      const uname =
        (r.username && r.username.trim()) ||
        (typeof r.userId === "number" ? `user-${r.userId}` : null);
      if (!uname) continue;

      players.add(uname);
      if (!byDate.has(r.date!)) byDate.set(r.date!, { date: r.date! });

      const bucket = byDate.get(r.date!)!;
      const current = typeof bucket[uname] === "number" ? (bucket[uname] as number) : 0;
      bucket[uname] = current + val;
    }

    const data = Array.from(byDate.values()).sort((a, b) =>
      (a.date as string).localeCompare(b.date as string)
    );
    const playerNames = Array.from(players).sort((a, b) => a.localeCompare(b));

    for (const dp of data) {
      for (const p of playerNames) {
        if (typeof dp[p] !== "number") dp[p] = 0;
      }
    }

    return { data, playerNames, warn: null };
  }, [rows]);

  const data = useMemo(() => {
    if (!cumulative) return base.data;
    const running: Record<string, number> = Object.fromEntries(
      base.playerNames.map((p) => [p, 0])
    ) as Record<string, number>;
    return base.data.map((row) => {
      const out: ScoreDataPoint = { date: row.date };
      for (const p of base.playerNames) {
        const v = Number(row[p] ?? 0);
        running[p] += Number.isFinite(v) ? v : 0;
        out[p] = running[p];
      }
      return out;
    });
  }, [base.data, base.playerNames, cumulative]);

  if (error) return <div className="bg-muted p-3 rounded-md text-sm">Error: {error}</div>;
  if (!rows) return <div className="bg-muted p-3 rounded-md text-sm">Laden…</div>;
  if (base.data.length === 0) return <div className="bg-muted p-3 rounded-md text-sm">Geen data</div>;

  return (
    <div className="bg-muted p-3 rounded-md text-sm">
      {/* Safety net: forceer verbergen van X-as-ticks/labels als iets ze toch injecteert */}
      <style>{`
        .recharts-xAxis .recharts-cartesian-axis-tick,
        .recharts-xAxis .recharts-cartesian-axis-line { display: none !important; }
      `}</style>

      <div className="mb-2 flex items-center justify-between">
        <div className="text-xs opacity-80">Scores</div>
        <button
          type="button"
          onClick={() => setCumulative((v) => !v)}
          className="rounded-md border border-white/30 px-2 py-1 text-xs hover:bg-white/10"
          aria-pressed={cumulative}
        >
          {cumulative ? "Toon per game" : "Toon cumulatief"}
        </button>
      </div>

      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.25)" strokeDasharray="4 4" />

          {/* X-as volledig verbergen */}
          <XAxis dataKey="date" hide tick={false} axisLine={false} tickLine={false} />

          <YAxis
            stroke="#fff"
            tick={{ fill: "#fff", fontSize: 12 }}
            axisLine={{ stroke: "rgba(255,255,255,0.5)" }}
            tickLine={{ stroke: "rgba(255,255,255,0.3)" }}
          />

          <Tooltip
            contentStyle={{
              background: "rgba(0,0,0,0.85)",
              border: "1px solid rgba(255,255,255,0.2)",
              color: "#fff",
            }}
            labelStyle={{ color: "#fff" }}
            itemStyle={{ color: "#fff" }}
          />

          <Legend wrapperStyle={{ color: "#fff", fontSize: 12 }} />

          {base.playerNames.map((player, index) => (
            <Line
              key={player}
              type="monotone"
              dataKey={player}
              stroke={COLORS[index % COLORS.length]}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
