// src/components/Wizards/CompleteGameWizard.tsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import WizardModal from "./WizardModal";
import { useBannerColor } from "../../context/ColorContext";

type Game = {
  gameId: number;
  title: string;
  difficulty: number | null;
  length: number | null;
  obtainLink: string | null;
  isCompleted?: boolean;
};

type GamesApiResponse = {
  items: Game[];
  total: number;
  page: number;
  pageSize: number;
};

type CompletedItem = {
  title: string;
  completionDate: string;
  score: number | null;
  isDlc: boolean;
};

type CompletedApiResponse = {
  items: CompletedItem[];
  total?: number;
  page?: number;
  pageSize?: number;
};

interface Props {
  open: boolean;
  onClose: () => void;
  onCompleted?: () => void; // nieuw: parent kan refreshen
}

const PAGE_SIZE = 50;

export default function CompleteGameWizard({ open, onClose, onCompleted }: Props) {
  const { bannerColor } = useBannerColor();

  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const [url, setUrl] = useState("");
  const [duration, setDuration] = useState("");
  const [customDate, setCustomDate] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [currentStep, setCurrentStep] = useState(0);

  // lijst + paginering
  const [items, setItems] = useState<Game[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / PAGE_SIZE)), [total]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const debounceRef = useRef<number | null>(null);

  // completed titels (voor graying out + non-clickable)
  const [completedSet, setCompletedSet] = useState<Set<string>>(new Set());

  // laad completed titels één keer bij openen
  useEffect(() => {
    if (!open) return;
    let aborted = false;
    (async () => {
      try {
        const params = new URLSearchParams({ page: "1", pageSize: "1000" });
        const devUserId = import.meta.env.VITE_DEV_USER_ID as string | undefined;
        if (devUserId) params.set("userId", devUserId);

        const res = await fetch(`/api/games/completed/my?${params.toString()}`, {
          credentials: "include",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: CompletedApiResponse = await res.json();
        if (aborted) return;
        const set = new Set((data.items ?? []).map((i) => i.title.trim().toLowerCase()));
        setCompletedSet(set);
      } catch {
        setCompletedSet(new Set());
      }
    })();
    return () => {
      aborted = true;
    };
  }, [open]);

  // reset naar pagina 1 bij nieuwe zoekterm
  useEffect(() => {
    setPage(1);
  }, [search]);

  // laad games (met search debounce + paginering)
  useEffect(() => {
    if (!open) return;
    if (debounceRef.current) window.clearTimeout(debounceRef.current);

    debounceRef.current = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(PAGE_SIZE),
        });
        if (search.trim()) params.set("q", search.trim());

        const res = await fetch(`/api/games?${params.toString()}`, {
          credentials: "include",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: GamesApiResponse = await res.json();

        const list = (data.items ?? []).map((g) => ({
          ...g,
          isCompleted: completedSet.has(g.title.trim().toLowerCase()),
        }));
        setItems(list);
        setTotal(data.total ?? 0);
      } catch (e: any) {
        setError(e?.message || "Failed to load games");
        setItems([]);
        setTotal(0);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [open, search, page, completedSet]);

  const steps = [
    {
      title: "Select a game",
      content: (
        <div>
          <input
            type="text"
            placeholder="Search a game..."
            className="mb-2 w-full p-2 rounded text-black"
            style={{ background: "#ffffff", border: "1px solid rgba(0,0,0,0.15)" }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {loading && (
            <div className="p-3 rounded-lg" style={{ background: "rgba(255,255,255,0.05)", color: "#ffffff99" }}>
              Loading...
            </div>
          )}
          {!loading && error && (
            <div className="p-3 rounded-lg" style={{ background: "rgba(255,0,0,0.15)", color: "#ffcccc" }}>
              {error}
            </div>
          )}

          <div className="max-h-96 overflow-y-auto space-y-2">
            {!loading &&
              !error &&
              items.map((game) => {
                const isSelected = selectedGame?.gameId === game.gameId;
                const disabled = !!game.isCompleted;
                const baseBg = disabled ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.05)";
                const hoverBg = disabled ? baseBg : "rgba(255,255,255,0.10)";
                const selectedBg = "rgba(255,255,255,0.20)";
                return (
                  <div
                    key={game.gameId}
                    className="p-3 rounded-lg transition-colors flex items-center justify-between"
                    style={{
                      backgroundColor: isSelected ? selectedBg : baseBg,
                      border: "1px solid rgba(255,255,255,0.10)",
                      color: disabled ? "#ffffff80" : "#ffffff",
                      opacity: disabled ? 0.7 : 1,
                      cursor: disabled ? "not-allowed" : "pointer",
                      pointerEvents: disabled ? "none" : "auto",
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected && !disabled) e.currentTarget.style.backgroundColor = hoverBg;
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) e.currentTarget.style.backgroundColor = baseBg;
                    }}
                    onClick={() => {
                      if (disabled) return;
                      setSelectedGame(game);
                      window.setTimeout(() => setCurrentStep(1), 100);
                    }}
                    aria-disabled={disabled}
                    title={disabled ? "Already completed" : undefined}
                    tabIndex={disabled ? -1 : 0}
                  >
                    <span>{game.title}</span>
                    {game.isCompleted && (
                      <span
                        className="text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider"
                        style={{
                          border: "1px solid rgba(255,255,255,0.3)",
                          background: "rgba(255,255,255,0.08)",
                          color: "#ffffffb3",
                        }}
                      >
                        Completed
                      </span>
                    )}
                  </div>
                );
              })}

            {!loading && !error && items.length === 0 && (
              <div className="p-3 rounded-lg" style={{ background: "rgba(255,255,255,0.05)", color: "#ffffff99" }}>
                No games found.
              </div>
            )}
          </div>

          {totalPages > 1 && (
            <div className="flex justify-end mt-3 text-sm text-white/80 items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1 || loading}
                className="px-3 py-1 rounded-md bg-white/10 hover:bg-white/20 transition disabled:opacity-30"
              >
                Previous
              </button>
              <span>
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages || loading}
                className="px-3 py-1 rounded-md bg-white/10 hover:bg-white/20 transition disabled:opacity-30"
              >
                Next
              </button>
            </div>
          )}
        </div>
      ),
      validate: () => false,
    },
    {
      title: "Fill in extra info",
      content: (
        <div className="space-y-3">
          <div>
            <label className="block font-semibold mb-1">Stream URL (optional)</label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full p-2 rounded"
              style={{ background: "rgba(255,255,255,0.05)", color: "#ffffff", border: "1px solid rgba(255,255,255,0.10)" }}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Hours played (optional)</label>
            <input
              type="number"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="w-full p-2 rounded"
              style={{ background: "rgba(255,255,255,0.05)", color: "#ffffff", border: "1px solid rgba(255,255,255,0.10)" }}
            />
          </div>
          <div>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={customDate} onChange={() => setCustomDate(!customDate)} />
              Choose another date
            </label>
            {customDate && (
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-2 p-2 rounded"
                style={{ background: "rgba(255,255,255,0.05)", color: "#ffffff", border: "1px solid rgba(255,255,255,0.10)" }}
              />
            )}
          </div>
        </div>
      ),
    },
    {
      title: "Confirmation",
      content: (
        <div className="space-y-2">
          <p><strong>Game:</strong> {selectedGame?.title}</p>
          <p><strong>Date:</strong> {customDate ? date : new Date().toISOString().slice(0, 10)}</p>
          {url && <p><strong>URL:</strong> {url}</p>}
          {duration && <p><strong>Hours played:</strong> {duration}</p>}
          <p>Are you sure you want to complete this game?</p>
        </div>
      ),
    },
  ];

  const onFinish = async () => {
    if (!selectedGame?.gameId) return;

    const payload = {
      gameId: selectedGame.gameId,
      date: customDate ? date : new Date().toISOString().slice(0, 10),
      streamUrl: url.trim() || null,
      hoursPlayed: duration !== "" ? Number(duration) : null,
    };

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const devUserId = import.meta.env.VITE_DEV_USER_ID as string | undefined;
    if (devUserId) headers["x-user-id"] = devUserId;

    try {
      const res = await fetch("/api/games/complete", {
        method: "POST",
        credentials: "include",
        headers,
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        console.error("Complete failed", await res.text());
        return;
      }
      onCompleted?.(); // parent laten refreshen
      onClose();       // sluit wizard
    } catch (err) {
      console.error("Complete error", err);
    }
  };

  return (
    <WizardModal
      open={open}
      onClose={onClose}
      steps={steps}
      onFinish={onFinish}
      currentStep={currentStep}
      setCurrentStep={setCurrentStep}
      bgColor={bannerColor}
    />
  );
}
