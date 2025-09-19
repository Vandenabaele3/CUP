// src/pages/Games.tsx
import React, { useEffect, useMemo, useState } from "react";
import { useBannerColor } from "../context/ColorContext";

/* Wizard robuust importeren */
import * as AddGameWizardMod from "../components/Wizards/AdminAddGameWizard";
const AdminAddGameWizard: any =
  (AddGameWizardMod as any).default ?? (AddGameWizardMod as any).AdminAddGameWizard;

/** ---------- Types ---------- */
type Difficulty = "Easy" | "Normal" | "Medium" | "Hard" | "Very Hard" | "Insane" | string;

type AdminItem = {
  id: string;
  title: string;
  created: string;   // yyyy-mm-dd of "-"
  isDlc: boolean;
  genre?: string;
  lengthMin?: number;      // duur in minuten (optioneel)
  difficulty?: Difficulty; // optioneel
};

type UpdateDelta = { title?: string; isDlc: boolean };
type ChangeSet = {
  adds: AdminItem[];
  updates: Record<string, UpdateDelta>;
  deletes: Map<string, { isDlc: boolean }>;
};

type RelationsByGame = Record<string, string[]>;

/** ---------- Const ---------- */
const PAGE_SIZE_OPTIONS = [5, 25, 50, 100] as const;
const DIFF_ORDER: Record<string, number> = {
  easy: 1, normal: 2, medium: 2, hard: 3, "very hard": 4, insane: 5,
};
/* # | Title(big) | Genre | Length(small) | Difficulty(small) | Actions(small) */
const GRID_COLS = "grid grid-cols-[56px,2fr,14rem,6rem,8rem,92px] gap-3";

/** ---------- Helpers ---------- */
function fmtDate(v: unknown): string {
  if (!v) return "-";
  const s = String(v);
  const t = Date.parse(s);
  if (!Number.isNaN(t)) return new Date(t).toISOString().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  return "-";
}
function fmtLength(min?: number) {
  if (!min || min <= 0) return undefined;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h${m ? ` ${m}m` : ""}` : `${m}m`;
}
function cmpStr(a?: string, b?: string) {
  return (a ?? "").localeCompare(b ?? "", undefined, { sensitivity: "base" });
}
function cmpNum(a?: number, b?: number) {
  const aa = Number.isFinite(a) ? (a as number) : Number.POSITIVE_INFINITY; // undefined -> einde
  const bb = Number.isFinite(b) ? (b as number) : Number.POSITIVE_INFINITY;
  return aa - bb;
}

function normalizeList(data: any, isDlc: boolean): AdminItem[] {
  const arr: any[] = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
  return arr
    .map((it) => {
      const idRaw =
        it.id ?? it.game_id ?? it.gameId ?? it.dlc_id ?? it.dlcId ?? it.slug ?? it.code;
      const titleRaw = it.title ?? it.game_title ?? it.name ?? it.dlc_title;
      const createdRaw =
        it.created ?? it.created_at ?? it.createdAt ?? it.added ?? it.added_at ?? it.addedAt;

      // Optionele attributen — alleen tonen als backend ze levert
      const genre =
        it.genre ??
        it.genres?.[0] ??
        it.category ??
        (Array.isArray(it.tags) ? it.tags.find((t: any) => typeof t === "string") : undefined);

      const lengthMin =
        it.lengthMin ??
        it.length_minutes ??
        it.durationMin ??
        (typeof it.length === "number" ? it.length : undefined) ??
        (typeof it.playtime_minutes === "number" ? it.playtime_minutes : undefined) ??
        (typeof it.playtime_hours === "number" ? Math.round(it.playtime_hours * 60) : undefined);

      const difficulty =
        it.difficulty ?? it.difficulty_level ?? it.diff ?? it.mode;

      if (!idRaw && !titleRaw) return null;
      return {
        id: String(idRaw ?? titleRaw),
        title: String(titleRaw ?? idRaw),
        created: fmtDate(createdRaw),
        isDlc,
        genre: genre ? String(genre) : undefined,
        lengthMin: Number.isFinite(lengthMin) ? Number(lengthMin) : undefined,
        difficulty: difficulty ? String(difficulty) : undefined,
      } as AdminItem;
    })
    .filter(Boolean) as AdminItem[];
}

/** Alle pagina's drainen — kiest het “beste” resultaat van alle strategieën */
async function fetchAll(base: string): Promise<any[] | null> {
  let best: any[] = [];
  // 1) page/pageSize
  try {
    const reqSize = 1000;
    let page = 1, out: any[] = [], prevFirstHash = "", seenTotal: number | undefined;
    for (let i = 0; i < 500; i++) {
      const u = new URL(base, location.origin);
      u.searchParams.set("page", String(page));
      u.searchParams.set("pageSize", String(reqSize));
      const r = await fetch(u.toString(), { credentials: "include" });
      if (!r.ok) throw new Error();
      const data = await r.json();
      const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
      if (Number.isFinite(data?.total)) seenTotal = Number(data.total);
      if (!items.length) break;
      const firstHash = JSON.stringify(items[0]);
      if (page > 1 && firstHash === prevFirstHash) break;
      prevFirstHash = firstHash;
      out = out.concat(items);
      if (seenTotal && out.length >= seenTotal) break;
      page += 1;
    }
    best = out;
  } catch {}
  // 2) limit/offset
  try {
    const reqLimit = 1000;
    let offset = 0, out: any[] = [], prevFirstHash = "", seenTotal: number | undefined;
    for (let i = 0; i < 500; i++) {
      const u = new URL(base, location.origin);
      u.searchParams.set("limit", String(reqLimit));
      u.searchParams.set("offset", String(offset));
      const r = await fetch(u.toString(), { credentials: "include" });
      if (!r.ok) throw new Error();
      const data = await r.json();
      const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
      if (Number.isFinite(data?.total)) seenTotal = Number(data.total);
      if (!items.length) break;
      const firstHash = JSON.stringify(items[0]);
      if (offset > 0 && firstHash === prevFirstHash) break;
      prevFirstHash = firstHash;
      out = out.concat(items);
      if (seenTotal && out.length >= seenTotal) break;
      offset += items.length;
    }
    if (out.length > best.length) best = out;
  } catch {}
  // 3) all=1
  try {
    const u = new URL(base, location.origin);
    u.searchParams.set("all", "1");
    const r = await fetch(u.toString(), { credentials: "include" });
    if (r.ok) {
      const data = await r.json();
      const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
      if (items.length > best.length) best = items;
    }
  } catch {}
  return best.length ? best : null;
}
async function fetchFirstOkAll(candidates: string[]): Promise<any[] | null> {
  let best: any[] = [];
  for (const url of candidates) {
    const all = await fetchAll(url);
    if (all && all.length > best.length) best = all;
  }
  return best.length ? best : null;
}

function isTempId(id: string) { return id.startsWith("tmp-"); }
function isNumericId(id: string) { return /^\d+$/.test(id.trim()); }

/** ---------- PageSize selector ---------- */
type PageSizeSelectProps = { value: number; onChange: (n: number) => void; options?: number[]; };
function PageSizeSelect({ value, onChange, options = PAGE_SIZE_OPTIONS as unknown as number[] }: PageSizeSelectProps) {
  return (
    <label className="flex items-center gap-2 text-xs text-white/80">
      <span>Items per pagina</span>
      <select
        aria-label="Items per pagina"
        value={value}
        onChange={(e) => {
          const next = Number(e.target.value);
          if (Number.isFinite(next) && next > 0) onChange(next);
        }}
        className="h-9 px-2 border rounded bg-white/90 text-black text-xs"
      >
        {options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
      </select>
    </label>
  );
}

/** ---------- Paginator ---------- */
type PaginatorProps = {
  page: number; pageSize: number; total: number;
  onPageChange: (page: number) => void;
  className?: string; dense?: boolean; align?: "left" | "center" | "right"; showRange?: boolean;
};
function Paginator({ page, pageSize, total, onPageChange, className = "", dense = false, align = "left", showRange = true }: PaginatorProps) {
  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
  const clamped = Math.min(Math.max(1, page), totalPages);
  const start = total === 0 ? 0 : (clamped - 1) * pageSize + 1;
  const end = Math.min(clamped * pageSize, total);
  const btnPad = dense ? "px-2 py-0.5 text-xs h-9" : "px-3 py-1 text-sm h-9";
  const txt = dense ? "text-xs" : "text-sm";
  const justify = align === "right" ? "justify-end" : align === "center" ? "justify-center" : "justify-start";
  return (
    <div className={`flex flex-wrap items-center gap-3 ${justify} ${className}`}>
      {showRange && <div className={`${txt} text-white/70`}>{start}–{end} van {total}</div>}
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => onPageChange(1)} disabled={clamped <= 1}
          className={`rounded-md ${btnPad} bg-white/5 hover:bg-white/10 transition disabled:opacity-30 text-white`} aria-label="Eerste pagina">«</button>
        <button type="button" onClick={() => onPageChange(clamped - 1)} disabled={clamped <= 1}
          className={`rounded-md ${btnPad} bg-white/5 hover:bg-white/10 transition disabled:opacity-30 text-white`}>Vorige</button>
        <span className={`${txt} text-white/80 px-1`}>Pagina {clamped} van {totalPages}</span>
        <button type="button" onClick={() => onPageChange(clamped + 1)} disabled={clamped >= totalPages}
          className={`rounded-md ${btnPad} bg-white/5 hover:bg-white/10 transition disabled:opacity-30 text-white`}>Volgende</button>
        <button type="button" onClick={() => onPageChange(totalPages)} disabled={clamped >= totalPages}
          className={`rounded-md ${btnPad} bg-white/5 hover:bg-white/10 transition disabled:opacity-30 text-white`} aria-label="Laatste pagina">»</button>
      </div>
    </div>
  );
}

/** ---------- Sortable Column Header ---------- */
type SortKey = "title" | "genre" | "length" | "difficulty";
function ColumnHeader({
  label, sortKey, activeKey, dir, onChange, align = "left",
}: {
  label: string; sortKey: SortKey; activeKey: SortKey; dir: "asc" | "desc";
  onChange: (k: SortKey) => void; align?: "left" | "center" | "right";
}) {
  const isActive = activeKey === sortKey;
  const justify = align === "right" ? "justify-end" : align === "center" ? "justify-center" : "justify-start";
  return (
    <button
      type="button"
      className={`group w-full flex ${justify} items-center gap-1 text-xs font-semibold text-white/90 hover:text-white`}
      onClick={() => onChange(sortKey)}
      title={`Sort by ${label}`}
    >
      <span>{label}</span>
      <span className={`opacity-${isActive ? "100" : "40"} group-hover:opacity-100 transition`}>
        {isActive ? (dir === "asc" ? "▲" : "▼") : "↕"}
      </span>
    </button>
  );
}

/** ---------- Component ---------- */
const Games: React.FC = () => {
  const { bannerColor } = useBannerColor();

  // Server snapshot
  const [serverItems, setServerItems] = useState<AdminItem[]>([]);

  // Local draft changes
  const [changes, setChanges] = useState<ChangeSet>({ adds: [], updates: {}, deletes: new Map() });

  // Relations
  const [rels, setRels] = useState<RelationsByGame>({});

  // UI state
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(5); // default 5
  const [q, setQ] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("title");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [openAddGame, setOpenAddGame] = useState(false);

  const dirtyCount = changes.adds.length + Object.keys(changes.updates).length + changes.deletes.size;
  const isDirty = dirtyCount > 0;

  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (!isDirty) return; e.preventDefault(); e.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  // Load server data
  useEffect(() => {
    let abort = false;
    async function load() {
      setLoading(true); setError(null);
      try {
        const gamesRaw = await fetchFirstOkAll(["/api/games", "/api/admin/games", "/api/catalog/games"]);
        const dlcsRaw  = await fetchFirstOkAll(["/api/dlcs", "/api/games/dlcs", "/api/admin/dlcs", "/api/catalog/dlcs"]);
        const games = normalizeList(gamesRaw, false);
        const dlcs  = normalizeList(dlcsRaw, true);

        const map = new Map<string, AdminItem>();
        [...games, ...dlcs].forEach((x) => {
          const key = `${x.isDlc ? "d" : "g"}:${x.id || x.title.toLowerCase()}`;
          map.set(key, x);
        });

        const merged = Array.from(map.values()).sort((a, b) => a.title.localeCompare(b.title));
        if (!abort) { setServerItems(merged); setPage(1); setRels({}); }
      } catch (e: any) {
        if (!abort) { setServerItems([]); setError(e?.message || "Failed to load games"); }
      } finally {
        if (!abort) setLoading(false);
      }
    }
    load();
    return () => { abort = true; };
  }, [refreshKey]);

  /** Draft: server - deletes + updates + adds */
  const draftItems = useMemo<AdminItem[]>(() => {
    let base = serverItems.filter((it) => !changes.deletes.has(it.id));
    base = base.map((it) => {
      const delta = changes.updates[it.id];
      return delta ? { ...it, ...delta } : it;
    });
    return [...base, ...changes.adds].sort((a, b) => a.title.localeCompare(b.title));
  }, [serverItems, changes]);

  /** Alleen games */
  const gamesOnly = useMemo(() => draftItems.filter((it) => !it.isDlc), [draftItems]);

  /** Search: title/genre/length/difficulty */
  const filteredGames = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return gamesOnly;
    return gamesOnly.filter((r) => {
      const hay = [
        r.title,
        r.genre,
        r.difficulty,
        fmtLength(r.lengthMin),
        r.lengthMin?.toString(),
      ].filter(Boolean).join(" ").toLowerCase();
      return hay.includes(term);
    });
  }, [gamesOnly, q]);

  /** Sort */
  const sortedGames = useMemo(() => {
    const list = [...filteredGames];
    list.sort((a, b) => {
      let res = 0;
      switch (sortBy) {
        case "title":      res = cmpStr(a.title, b.title); break;
        case "genre":      res = cmpStr(a.genre, b.genre); break;
        case "length":     res = cmpNum(a.lengthMin, b.lengthMin); break;
        case "difficulty": {
          const da = DIFF_ORDER[(a.difficulty ?? "").toLowerCase()] ?? 999;
          const db = DIFF_ORDER[(b.difficulty ?? "").toLowerCase()] ?? 999;
          res = da - db || cmpStr(a.difficulty, b.difficulty);
          break;
        }
      }
      return sortDir === "asc" ? res : -res;
    });
    return list;
  }, [filteredGames, sortBy, sortDir]);

  /** Paginatie */
  const total = sortedGames.length;
  const pagedGames = useMemo(() => {
    const start = (page - 1) * pageSize;
    return sortedGames.slice(start, start + pageSize);
  }, [sortedGames, page, pageSize]);

  /** DLC’s (alleen ids) voor zichtbare games */
  useEffect(() => {
    (async () => {
      const tasks: Promise<void>[] = [];
      for (const row of pagedGames) {
        if (isNumericId(row.id) && rels[row.id] === undefined) {
          const gameId = Number(row.id);
          tasks.push(
            fetch(`/api/admin/games/${gameId}/dlcs`, { credentials: "include" })
              .then((r) => (r.ok ? r.json() : Promise.reject()))
              .then((data) => {
                const ids: string[] = Array.isArray(data?.items)
                  ? data.items.map((x: any) => String(x?.dlc_id ?? x?.dlcId ?? x?.id))
                  : [];
                setRels((prev) => ({ ...prev, [row.id]: ids }));
              })
              .catch(() => setRels((prev) => ({ ...prev, [row.id]: [] })))
          );
        }
      }
      if (tasks.length) await Promise.allSettled(tasks);
    })();
  }, [pagedGames, rels]);

  /** Local ops */
  function addLocal(kind: "game" | "dlc", titleRaw?: string) {
    if (kind === "game") { setOpenAddGame(true); return; }
    const title = titleRaw ?? prompt("DLC title:") ?? "";
    if (!title.trim()) return;
    const tmp: AdminItem = {
      id: `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim(),
      created: fmtDate(new Date().toISOString()),
      isDlc: true,
    };
    setChanges((c) => ({ ...c, adds: [tmp, ...c.adds] }));
    setSaveError(null);
    setPage(1);
  }
  function editLocal(row: AdminItem) {
    const title = prompt("New title:", row.title);
    if (!title || !title.trim()) return;
    if (isTempId(row.id)) {
      setChanges((c) => ({ ...c, adds: c.adds.map((a) => (a.id === row.id ? { ...a, title: title.trim() } : a)) }));
    } else {
      setChanges((c) => ({
        ...c,
        updates: { ...c.updates, [row.id]: { ...(c.updates[row.id] ?? { isDlc: row.isDlc }), title: title.trim() } },
      }));
    }
    setSaveError(null);
  }
  function deleteLocal(row: AdminItem) {
    if (!confirm(`Delete: ${row.title}?`)) return;
    if (isTempId(row.id)) {
      setChanges((c) => ({ ...c, adds: c.adds.filter((a) => a.id !== row.id) }));
    } else {
      setChanges((c) => {
        const next = new Map(c.deletes); next.set(row.id, { isDlc: row.isDlc });
        const ups = { ...c.updates }; delete ups[row.id];
        return { ...c, deletes: next, updates: ups };
      });
    }
    setSaveError(null);
  }
  function revertAll() {
    if (!isDirty) return;
    if (!confirm("Discard all local changes?")) return;
    setChanges({ adds: [], updates: {}, deletes: new Map() });
    setSaveError(null);
  }

  /** Save ops (zelfde als eerder) */
  async function tryBulkSave(): Promise<boolean> {
    const createDlcs = changes.adds.filter((a) => a.isDlc).map((a) => ({ title: a.title }));
    const updateGames = Object.entries(changes.updates).filter(([, d]) => !d.isDlc)
      .map(([id, d]) => ({ id, ...(d.title ? { title: d.title } : {}) }));
    const updateDlcs = Object.entries(changes.updates).filter(([, d]) => d.isDlc)
      .map(([id, d]) => ({ id, ...(d.title ? { title: d.title } : {}) }));
    const deleteGames = Array.from(changes.deletes.entries()).filter(([, v]) => !v.isDlc).map(([id]) => id);
    const deleteDlcs = Array.from(changes.deletes.entries()).filter(([, v]) => v.isDlc).map(([id]) => id);

    if (createDlcs.length || updateDlcs.length || deleteDlcs.length) {
      const r = await fetch("/api/admin/bulk", {
        method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ kind: "dlcs", create: createDlcs, update: updateDlcs, delete: deleteDlcs }),
      });
      if (!r.ok) return false;
    }
    if (updateGames.length || deleteGames.length) {
      const r = await fetch("/api/admin/bulk", {
        method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ kind: "games", create: [], update: updateGames, delete: deleteGames }),
      });
      if (!r.ok) return false;
    }
    return true;
  }
  async function saveSequential(): Promise<string[]> {
    const errors: string[] = [];
    for (const a of changes.adds) {
      if (!a.isDlc) continue;
      try {
        const r = await fetch("/api/admin/dlcs", {
          method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include",
          body: JSON.stringify({ title: a.title }),
        });
        if (!r.ok) errors.push(`Create DLC failed: ${a.title}`);
      } catch { errors.push(`Create DLC failed: ${a.title}`); }
    }
    for (const [id, delta] of Object.entries(changes.updates)) {
      try {
        const r = await fetch(`/api/admin/${delta.isDlc ? "dlcs" : "games"}/${id}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include",
          body: JSON.stringify({ ...(delta.title ? { title: delta.title } : {}) }),
        });
        if (!r.ok) errors.push(`Update failed: ${id}`);
      } catch { errors.push(`Update failed: ${id}`); }
    }
    for (const [id, v] of changes.deletes.entries()) {
      try {
        const r = await fetch(`/api/admin/${v.isDlc ? "dlcs" : "games"}/${id}`, {
          method: "DELETE", credentials: "include",
        });
        if (!r.ok) errors.push(`Delete failed: ${id}`);
      } catch { errors.push(`Delete failed: ${id}`); }
    }
    return errors;
  }
  async function handleSave() {
    if (!isDirty || saving) return;
    setSaving(true); setSaveError(null);
    try {
      const bulkOk = await tryBulkSave();
      if (!bulkOk) {
        const errs = await saveSequential();
        if (errs.length) { setSaveError(errs.join(", ")); return; }
      }
      setChanges({ adds: [], updates: {}, deletes: new Map() });
      setRefreshKey((k) => k + 1);
    } finally { setSaving(false); }
  }

  /** ---------- Render ---------- */
  function handleHeaderSort(k: SortKey) {
    if (sortBy === k) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortBy(k); setSortDir("asc"); }
    setPage(1);
  }

  return (
    <div className="w-full px-0 pt-6 pb-10">
      <div className="w-full p-4 rounded-xl shadow-md border border-white/10" style={{ backgroundColor: bannerColor }}>
        {/* Top toolbar */}
        <div className="flex flex-wrap items-center gap-3 justify-between mb-2">
          <div className="flex items-center gap-3 shrink-0">
            <PageSizeSelect value={pageSize} onChange={(n) => { setPageSize(n); setPage(1); }} options={[5, 25, 50, 100]} />
            <Paginator page={page} pageSize={pageSize} total={total} onPageChange={setPage} dense align="left" />
          </div>
          <div className="flex-1 min-w-[260px]">
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Search..."
              className="h-9 w-full rounded-lg border border-white/20 bg-white/10 px-3 text-white placeholder-white/60 outline-none focus:border-white/40"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              className={`h-9 text-white text-sm px-3 rounded-lg ${isDirty ? "bg-emerald-500/80 hover:bg-emerald-500" : "bg-white/10"} disabled:opacity-50`}
              onClick={handleSave}
              disabled={!isDirty || saving}
              title={isDirty ? "Save pending changes" : "Nothing to save"}
            >
              {saving ? "Saving..." : `Save${isDirty ? ` (${dirtyCount})` : ""}`}
            </button>
            <button className="h-9 bg-white/10 hover:bg-white/20 text-white text-sm px-3 rounded-lg" onClick={() => addLocal("dlc")}>Add DLC</button>
            <button className="h-9 bg-white/10 hover:bg-white/20 text-white text-sm px-3 rounded-lg" onClick={() => setOpenAddGame(true)}>Add Game</button>
          </div>
        </div>

        {isDirty && (
          <div className="flex items-center justify-between mb-3 text-xs">
            <span className="text-white/60">Unsaved changes: {dirtyCount}</span>
            <button className="text-white/70 hover:text-white underline underline-offset-2" onClick={revertAll}>Revert all</button>
          </div>
        )}

        {loading && <div className="p-4 rounded-lg bg-white/5 text-white/60">Loading...</div>}
        {!loading && error && <div className="p-4 rounded-lg bg-red-500/20 text-red-200">{error}</div>}
        {!loading && saveError && <div className="p-4 rounded-lg bg-red-500/20 text-red-200 mb-3">{saveError}</div>}

        {!loading && !error && (
          <>
            {/* ===== TABLE HEADER ===== */}
            <div className={`px-4 py-2 rounded-lg bg-white/10 ${GRID_COLS} text-white/80 mb-2`}>
              <div className="text-xs font-semibold flex items-center">#</div>
              <ColumnHeader label="Title"      sortKey="title"      activeKey={sortBy} dir={sortDir} onChange={handleHeaderSort} />
              <ColumnHeader label="Genre"      sortKey="genre"      activeKey={sortBy} dir={sortDir} onChange={handleHeaderSort} />
              <ColumnHeader label="Length"     sortKey="length"     activeKey={sortBy} dir={sortDir} onChange={handleHeaderSort} align="right" />
              <ColumnHeader label="Difficulty" sortKey="difficulty" activeKey={sortBy} dir={sortDir} onChange={handleHeaderSort} align="center" />
              <div className="text-xs font-semibold text-right">Actions</div>
            </div>

            {/* ===== ROWS ===== */}
            <div className="space-y-2">
              {pagedGames.map((game, idx) => {
                const rowNumber = (page - 1) * pageSize + idx + 1;
                const isNew = isTempId(game.id);
                const isEdited = !isNew && Boolean(changes.updates[game.id]);
                const isDeleted = !isNew && changes.deletes.has(game.id);

                return (
                  <div key={`game-${game.id}`}>
                    <div className={`p-4 rounded-lg transition bg-white/5 hover:bg-white/10 ${GRID_COLS} ${isDeleted ? "opacity-60 line-through" : ""}`}>
                      {/* # */}
                      <div className="flex items-center">
                        <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold border text-white/60 border-white/20 bg-white/10">
                          {rowNumber}
                        </div>
                      </div>

                      {/* Title (groot) */}
                      <div className="flex items-center gap-2 text-white font-semibold min-w-0">
                        <span className="truncate">{game.title}</span>
                        {isNew && (
                          <span className="px-2 py-0.5 text-[10px] rounded-full border border-emerald-400/50 text-emerald-200/90 bg-emerald-400/10 uppercase tracking-wider">New</span>
                        )}
                        {isEdited && (
                          <span className="px-2 py-0.5 text-[10px] rounded-full border border-blue-400/50 text-blue-200/90 bg-blue-400/10 uppercase tracking-wider">Edited</span>
                        )}
                        {isDeleted && (
                          <span className="px-2 py-0.5 text-[10px] rounded-full border border-red-400/50 text-red-200/90 bg-red-400/10 uppercase tracking-wider">Deleted</span>
                        )}
                      </div>

                      {/* Genre */}
                      <div className="flex items-center text-sm text-white/80 truncate">
                        {game.genre ?? "—"}
                      </div>

                      {/* Length (klein, rechts) */}
                      <div className="flex items-center justify-end text-xs text-white/80 tabular-nums">
                        {fmtLength(game.lengthMin) ?? "—"}
                      </div>

                      {/* Difficulty (klein, center) */}
                      <div className="flex items-center justify-center text-xs text-white/80 truncate">
                        {game.difficulty ?? "—"}
                      </div>

                      {/* Actions (klein, rechts) */}
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          aria-label="Edit"
                          onClick={() => editLocal(game)}
                          className="h-8 rounded-md px-2 border border-white/70 text-white hover:bg-white/10 disabled:opacity-40"
                          disabled={isDeleted}
                          title="Rename"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
                            className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}
                            strokeLinecap="round" strokeLinejoin="round">
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          aria-label="Delete"
                          onClick={() => deleteLocal(game)}
                          className="h-8 rounded-md px-2 border border-white/70 text-white hover:bg-white/10"
                          title="Delete"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
                            className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}
                            strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6" />
                            <path d="M14 11v6" />
                            <path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
                          </svg>
                        </button>
                      </div>
                    </div>

                    {/* DLC’s (ongewijzigd, compact) */}
                    {(rels[game.id]?.length ?? 0) > 0 && (
                      <div className="ml-14 pl-4 border-l border-white/15 space-y-2 mt-2">
                        {rels[game.id]!.map((dlcId) => {
                          const dlc = draftItems.find((it) => it.isDlc && String(it.id) === String(dlcId));
                          if (!dlc) return null;
                          const isNewC = isTempId(dlc.id);
                          const isEditedC = !isNewC && Boolean(changes.updates[dlc.id]);
                          const isDeletedC = !isNewC && changes.deletes.has(dlc.id);
                          return (
                            <div key={`dlc-${dlc.id}`} className={`relative flex justify-between items-center p-3 rounded-lg bg-white/5 hover:bg-white/10 ${isDeletedC ? "opacity-60 line-through" : ""}`}>
                              <div className="absolute -left-4 top-1/2 -translate-y-1/2 h-px w-5 bg-white/40" />
                              <div className="text-white font-medium flex items-center gap-2">
                                <span>{dlc.title}</span>
                                <span className="px-2 py-0.5 text-[10px] rounded-full border border-yellow-400/50 text-yellow-200/90 bg-yellow-400/10 uppercase tracking-wider">DLC</span>
                                {isNewC && <span className="px-2 py-0.5 text-[10px] rounded-full border border-emerald-400/50 text-emerald-200/90 bg-emerald-400/10 uppercase tracking-wider">New</span>}
                                {isEditedC && <span className="px-2 py-0.5 text-[10px] rounded-full border border-blue-400/50 text-blue-200/90 bg-blue-400/10 uppercase tracking-wider">Edited</span>}
                                {isDeletedC && <span className="px-2 py-0.5 text-[10px] rounded-full border border-red-400/50 text-red-200/90 bg-red-400/10 uppercase tracking-wider">Deleted</span>}
                              </div>
                              <div className="flex items-center gap-2">
                                <button type="button" aria-label="Edit DLC" onClick={() => editLocal(dlc)}
                                  className="h-8 rounded-md px-2 border border-white/70 text-white hover:bg-white/10 disabled:opacity-40" disabled={isDeletedC} title="Rename">
                                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
                                    className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}
                                    strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M12 20h9" />
                                    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                                  </svg>
                                </button>
                                <button type="button" aria-label="Delete DLC" onClick={() => deleteLocal(dlc)}
                                  className="h-8 rounded-md px-2 border border-white/70 text-white hover:bg-white/10" title="Delete">
                                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
                                    className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}
                                    strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="3 6 5 6 21 6" />
                                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                                    <path d="M10 11v6" />
                                    <path d="M14 11v6" />
                                    <path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
                                  </svg>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {pagedGames.length === 0 && (
                <div className="p-4 rounded-lg bg-white/5 text-white/60">No games found.</div>
              )}
            </div>

            {/* Bottom paginator */}
            <div className="mt-4 flex">
              <Paginator page={page} pageSize={pageSize} total={total} onPageChange={setPage} align="right" className="ml-auto" />
            </div>
          </>
        )}
      </div>

      {/* Add Game Wizard */}
      {AdminAddGameWizard && (
        <AdminAddGameWizard
          open={openAddGame}
          onClose={() => setOpenAddGame(false)}
          onCreated={() => { setOpenAddGame(false); setRefreshKey((k: number) => k + 1); }}
        />
      )}
    </div>
  );
};

export default Games;
