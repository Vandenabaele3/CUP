// src/components/widgets/TopGenresBarChart.tsx
import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
} from "recharts";

type GenreData = { genre: string; count: number };
type Props = {
  data?: GenreData[];   // optioneel extern
  limit?: number;       // aantal staven (komt uit dropdown in header)
  defaultLimit?: number;
};

/** Grote, contrastrijke set (20+) voor veel variatie op dark UI */
const COLOR_POOL = [
  "#4E79A7", "#F28E2B", "#E15759", "#76B7B2", "#59A14F",
  "#EDC948", "#B07AA1", "#FF9DA7", "#9C755F", "#BAB0AC",
  "#1F77B4", "#FF7F0E", "#2CA02C", "#D62728", "#9467BD",
  "#8C564B", "#E377C2", "#7F7F7F", "#BCBD22", "#17BECF",
  "#2E86AB", "#A23B72", "#6CC551", "#F4A259", "#3BBA9C",
];

const colorFor = (key: string) => {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return COLOR_POOL[h % COLOR_POOL.length];
};

/** Label renderer: binnen de bar als die lang genoeg is, anders buiten rechts */
const BarValueLabel = (props: any) => {
  const { x, y, width, height, value } = props;
  const inside = width >= 28;
  const tx = inside ? x + width - 6 : x + width + 6;
  const ty = y + height / 2 + 4;
  return (
    <text
      x={tx}
      y={ty}
      textAnchor={inside ? "end" : "start"}
      fill="#ffffff"
      fontSize={12}
      style={{ pointerEvents: "none" }}
    >
      {value}
    </text>
  );
};

const TopGenresBarChart: React.FC<Props> = ({ data, limit, defaultLimit = 6 }) => {
  const [rows, setRows] = useState<GenreData[] | null>(data ?? null);
  const effLimit = Math.max(1, limit ?? defaultLimit);
  const [error, setError] = useState<string | null>(null);

  // Ruime fetch zodat dropdown >6 mogelijk blijft
  useEffect(() => {
    if (data) return;
    const ac = new AbortController();
    (async () => {
      try {
        setError(null);
        const res = await fetch("/api/games/genres/top?limit=50", { signal: ac.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        setRows(Array.isArray(json?.items) ? json.items : []);
      } catch (e: any) {
        if (e?.name !== "AbortError") setError(e?.message ?? "Kon data niet laden");
      }
    })();
    return () => ac.abort();
  }, [data]);

  const sorted = useMemo(() => {
    const src = rows ?? [];
    return [...src].sort((a, b) => b.count - a.count);
  }, [rows]);

  const maxAvailable = sorted.length || effLimit;
  const safeLimit = Math.min(effLimit, maxAvailable);
  const topGenres = useMemo(() => sorted.slice(0, safeLimit), [sorted, safeLimit]);

  // hoogte schaalt mee
  const height = Math.max(160, 28 * topGenres.length + 20);

  if (error) return <div className="bg-muted p-3 rounded-md shadow-sm text-sm">Error: {error}</div>;
  if (!rows) return <div className="bg-muted p-3 rounded-md shadow-sm text-sm">Laden…</div>;
  if (!topGenres.length) return <div className="bg-muted p-3 rounded-md shadow-sm text-sm">Geen data</div>;

  return (
    <div className="bg-muted p-3 rounded-md shadow-sm text-sm">
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={topGenres} layout="vertical" barCategoryGap={8}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="genre" width={140} />
          <Tooltip
            cursor={{ fill: "rgba(0,0,0,0.25)" }}
            contentStyle={{
              background: "rgba(0,0,0,0.95)",
              border: "1px solid rgba(255,255,255,0.15)",
              color: "#fff",
            }}
            labelStyle={{ color: "#fff" }}
            formatter={(v: any) => [v, "games"]}
          />
          <Bar dataKey="count" radius={[6, 6, 6, 6]}>
            <LabelList dataKey="count" content={<BarValueLabel />} />
            {topGenres.map((r, i) => (
              <Cell key={r.genre + i} fill={colorFor(r.genre)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default TopGenresBarChart;

/** Dropdown voor in de widget-header (ongewijzigd) */
export const GenresLimitSelect: React.FC<{
  value: number; onChange: (n: number) => void; max?: number;
}> = ({ value, onChange, max = 20 }) => {
  const opts: number[] = [];
  for (let n = 3; n <= max; n++) opts.push(n);
  return (
    <select
      aria-label="Aantal genres"
      className="text-xs rounded px-2 py-1 border border-white/30 bg-black/80 text-white"
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    >
      {opts.map((n) => (
        <option key={n} value={n} className="bg-black text-white">{n}</option>
      ))}
    </select>
  );
};
