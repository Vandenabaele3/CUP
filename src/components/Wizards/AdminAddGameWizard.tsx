// src/components/Wizards/AdminAddGameWizard.tsx
import React, { useEffect, useMemo, useState } from "react";

/** ---------- Types ---------- */
type Game = {
  gameId: number;
  title: string;
  difficulty: number;
  length: number;
};

type Genre = {
  id: string | number;
  name: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated?: (game: Game) => void; // bv. lijst refreshen
};

/** ---------- Utils ---------- */
function parseNum(value: string): number | null {
  if (value == null) return null;
  const n = Number.parseFloat(value.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

async function safeError(res: Response): Promise<string | null> {
  try {
    const data = await res.json();
    return (data as any)?.error ?? null;
  } catch {
    try {
      const txt = await res.text();
      return txt || null;
    } catch {
      return null;
    }
  }
}

function normalizeGenres(raw: any): Genre[] {
  const arr: any[] = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
  const out = arr
    .map((it) => {
      const id = it.genre_id ?? it.genreId ?? it.id ?? it.code;
      const name = it.genre ?? it.name ?? it.title;
      if (id == null || !name) return null;
      return { id, name: String(name) } as Genre;
    })
    .filter(Boolean) as Genre[];
  out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

/** ---------- Component ---------- */
export default function AdminAddGameWizard({ open, onClose, onCreated }: Props) {
  const [step, setStep] = useState(0); // 0: title, 1: metrics, 2: genre, 3: confirm

  // form state
  const [title, setTitle] = useState("");
  const [difficultyInput, setDifficultyInput] = useState("5.5");
  const [lengthInput, setLengthInput] = useState("8");

  // genre state
  const [genres, setGenres] = useState<Genre[]>([]);
  const [genreLoading, setGenreLoading] = useState(false);
  const [genreError, setGenreError] = useState<string | null>(null);
  const [selectedGenreId, setSelectedGenreId] = useState<string | number | "">("");
  const [genreQ, setGenreQ] = useState("");

  // ui state
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // reset bij openen/sluiten
  useEffect(() => {
    if (open) {
      setStep(0);
      setTitle("");
      setDifficultyInput("5.5");
      setLengthInput("8");
      setGenres([]);
      setSelectedGenreId("");
      setGenreQ("");
      setGenreLoading(false);
      setGenreError(null);
      setSaving(false);
      setError(null);
    }
  }, [open]);

  // laad genres bij openen
  useEffect(() => {
    if (!open) return;
    let abort = false;
    (async () => {
      setGenreLoading(true);
      setGenreError(null);
      try {
        const candidates = ["/api/genres", "/api/admin/genres", "/api/catalog/genres"];
        let data: any = null;
        for (const url of candidates) {
          try {
            const r = await fetch(url, { credentials: "include" });
            if (!r.ok) continue;
            data = await r.json();
            break;
          } catch {}
        }
        if (!data) throw new Error("Genres laden mislukt");
        const list = normalizeGenres(data);
        if (!abort) {
          setGenres(list);
        }
      } catch (e: any) {
        if (!abort) setGenreError(e?.message || "Genres laden mislukt");
      } finally {
        if (!abort) setGenreLoading(false);
      }
    })();
    return () => {
      abort = true;
    };
  }, [open]);

  const difficultyNum = useMemo(() => parseNum(difficultyInput), [difficultyInput]);
  const lengthNum = useMemo(() => parseNum(lengthInput), [lengthInput]);

  // zoekfilter (client-side)
  const filteredGenres = useMemo(() => {
    const q = genreQ.trim().toLowerCase();
    if (!q) return genres;
    return genres.filter((g) => g.name.toLowerCase().includes(q));
  }, [genres, genreQ]);

  // validaties per stap
  const stepValid = useMemo(() => {
    if (step === 0) return title.trim().length >= 2;
    if (step === 1) return difficultyNum !== null && lengthNum !== null;
    if (step === 2) return selectedGenreId !== "";
    return true;
  }, [step, title, difficultyNum, lengthNum, selectedGenreId]);

  const next = () => {
    if (!stepValid) return;
    setError(null);
    setStep((s) => Math.min(3, s + 1));
  };
  const back = () => {
    setError(null);
    setStep((s) => Math.max(0, s - 1));
  };

  async function attachGenre(gameId: number, genreId: string | number) {
    try {
      const r = await fetch("/api/admin/game-genres", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ gameId, genreId }),
      });
      if (r.ok) return true;
    } catch {}
    try {
      const r = await fetch(`/api/admin/games/${gameId}/genres`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ genreId }),
      });
      if (r.ok) return true;
    } catch {}
    return false;
  }

  async function save() {
    if (!stepValid) return;
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: title.trim(),
        difficulty: difficultyNum,
        length: lengthNum,
      };
      const res = await fetch("/api/admin/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const msg = await safeError(res);
        throw new Error(msg || `HTTP ${res.status}`);
      }
      const data: Game = await res.json();

      if (selectedGenreId === "") {
        throw new Error("Kies een genre.");
      }
      const ok = await attachGenre(data.gameId, selectedGenreId);
      if (!ok) throw new Error("Genre koppelen mislukt.");

      onCreated?.(data);
      onClose();
    } catch (e: any) {
      setError(e?.message ?? "Opslaan mislukt");
      setStep(3);
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[9999]">
      {/* backdrop */}
      <div
        className="absolute inset-0 bg-black/60"
        onClick={() => !saving && onClose()}
        aria-hidden
      />
      {/* modal */}
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div
          className="w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border"
          style={{ background: "rgba(0,0,0,0.35)", borderColor: "rgba(255,255,255,0.12)" }}
        >
          {/* header */}
          <div className="flex items-center justify-between border-b px-5 py-4" style={{ borderColor: "rgba(255,255,255,0.12)" }}>
            <h2 className="text-lg font-semibold text-white">Add Game</h2>
            <button
              className="rounded-md p-1.5 text-white/80 hover:bg-white/10"
              onClick={() => !saving && onClose()}
              aria-label="Close"
            >
              ✕
            </button>
          </div>

          {/* stepper */}
          <div className="flex items-center gap-2 px-5 pt-4 text-sm">
            <StepDarkDot active={step >= 0} current={step === 0} label="Titel" />
            <DarkLine />
            <StepDarkDot active={step >= 1} current={step === 1} label="Metrics" />
            <DarkLine />
            <StepDarkDot active={step >= 2} current={step === 2} label="Genre" />
            <DarkLine />
            <StepDarkDot active={step >= 3} current={step === 3} label="Bevestigen" />
          </div>

          {/* body */}
          <div className="px-5 py-4">
            {step === 0 && (
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-white">Titel</label>
                <input
                  className="w-full rounded-xl px-3 py-2 outline-none placeholder-white/50"
                  style={{ background: "rgba(255,255,255,0.05)", color: "#ffffff", border: "1px solid rgba(255,255,255,0.10)" }}
                  placeholder="bv. Elden Ring"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <p className="text-xs" style={{ color: "#ffffff99" }}>
                  Minimaal 2 karakters. Je kunt dit later nog aanpassen.
                </p>
              </div>
            )}

            {step === 1 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-semibold text-white">Difficulty</label>
                  <input
                    className="w-full rounded-xl px-3 py-2 outline-none placeholder-white/50"
                    inputMode="decimal"
                    placeholder="bv. 7.5"
                    style={{ background: "rgba(255,255,255,0.05)", color: "#ffffff", border: "1px solid rgba(255,255,255,0.10)" }}
                    value={difficultyInput}
                    onChange={(e) => setDifficultyInput(e.target.value)}
                  />
                  <p className="mt-1 text-xs" style={{ color: "#ffffff99" }}>
                    Numeriek (komma of punt toegestaan).
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-white">Length (uren)</label>
                  <input
                    className="w-full rounded-xl px-3 py-2 outline-none placeholder-white/50"
                    inputMode="decimal"
                    placeholder="bv. 12"
                    style={{ background: "rgba(255,255,255,0.05)", color: "#ffffff", border: "1px solid rgba(255,255,255,0.10)" }}
                    value={lengthInput}
                    onChange={(e) => setLengthInput(e.target.value)}
                  />
                  <p className="mt-1 text-xs" style={{ color: "#ffffff99" }}>
                    Numeriek (komma of punt toegestaan).
                  </p>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-white">Genre</label>

                {/* Search input */}
                <input
                  className="w-full rounded-xl px-3 py-2 outline-none placeholder-white/50 mb-2"
                  style={{ background: "rgba(255,255,255,0.05)", color: "#ffffff", border: "1px solid rgba(255,255,255,0.10)" }}
                  placeholder="Zoek een genre…"
                  value={genreQ}
                  onChange={(e) => setGenreQ(e.target.value)}
                />

                {/* States */}
                {genreLoading && (
                  <div className="rounded-xl px-3 py-2 text-sm" style={{ background: "rgba(255,255,255,0.05)", color: "#ffffff99" }}>
                    Genres laden…
                  </div>
                )}
                {!genreLoading && genreError && (
                  <div className="rounded-xl px-3 py-2 text-sm" style={{ background: "rgba(255,0,0,0.15)", color: "#ffcccc" }}>
                    {genreError}
                  </div>
                )}

                {/* List */}
                {!genreLoading && !genreError && (
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {filteredGenres.map((g) => {
                      const isSelected = String(selectedGenreId) === String(g.id);
                      return (
                        <button
                          key={String(g.id)}
                          type="button"
                          onClick={() => setSelectedGenreId(g.id)}
                          className="w-full text-left rounded-lg px-3 py-2 border transition"
                          style={{
                            borderColor: isSelected ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.10)",
                            background: isSelected ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.05)",
                            color: "#ffffff",
                          }}
                          onMouseEnter={(e) => {
                            if (!isSelected) e.currentTarget.style.backgroundColor = "rgba(255,255,255,0.10)";
                          }}
                          onMouseLeave={(e) => {
                            if (!isSelected) e.currentTarget.style.backgroundColor = "rgba(255,255,255,0.05)";
                          }}
                        >
                          {g.name}
                        </button>
                      );
                    })}

                    {filteredGenres.length === 0 && (
                      <div className="rounded-xl px-3 py-2 text-sm" style={{ background: "rgba(255,255,255,0.05)", color: "#ffffff99" }}>
                        Geen resultaten.
                      </div>
                    )}
                  </div>
                )}

                <p className="text-xs" style={{ color: "#ffffff99" }}>
                  Verplicht veld.
                </p>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-3">
                <Row label="Titel" value={title.trim()} />
                <Row label="Difficulty" value={difficultyNum ?? "—"} />
                <Row label="Length (uren)" value={lengthNum ?? "—"} />
                <Row
                  label="Genre"
                  value={
                    genres.find((g) => String(g.id) === String(selectedGenreId))?.name ?? "—"
                  }
                />
                <p className="text-xs" style={{ color: "#ffffff99" }}>
                  Controleer de gegevens en klik op <span className="font-medium">Opslaan</span>.
                </p>
                {error && (
                  <div className="rounded-xl px-3 py-2 text-sm" style={{ background: "rgba(255,0,0,0.15)", color: "#ffcccc" }}>
                    {error}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* footer */}
          <div className="flex items-center justify-between gap-2 border-t px-5 py-4" style={{ borderColor: "rgba(255,255,255,0.12)" }}>
            <button
              className="rounded-xl px-4 py-2 text-sm text-white/90 hover:bg-white/10"
              onClick={() => !saving && onClose()}
              disabled={saving}
            >
              Annuleren
            </button>
            <div className="flex items-center gap-2">
              {step > 0 && (
                <button
                  className="rounded-xl px-4 py-2 text-sm text-white/90 hover:bg-white/10"
                  onClick={back}
                  disabled={saving}
                >
                  Terug
                </button>
              )}
              {step < 3 && (
                <button
                  className={`rounded-xl px-4 py-2 text-sm text-white ${
                    stepValid ? "bg-white/20 hover:bg-white/30" : "bg-white/10 opacity-50"
                  }`}
                  onClick={next}
                  disabled={!stepValid || saving}
                >
                  Volgende
                </button>
              )}
              {step === 3 && (
                <button
                  className={`rounded-xl px-4 py-2 text-sm text-white ${
                    stepValid ? "bg-white/20 hover:bg-white/30" : "bg-white/10 opacity-50"
                  }`}
                  onClick={save}
                  disabled={!stepValid || saving}
                >
                  {saving ? "Opslaan…" : "Opslaan"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** ---------- Subcomponents ---------- */
function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div
      className="flex items-center justify-between rounded-xl px-3 py-2"
      style={{ border: "1px solid rgba(255,255,255,0.10)", background: "rgba(255,255,255,0.05)", color: "#ffffff" }}
    >
      <span className="text-sm" style={{ color: "#ffffff99" }}>{label}</span>
      <span className="text-sm font-medium">{String(value)}</span>
    </div>
  );
}

function DarkLine() {
  return <div className="h-px flex-1" style={{ background: "rgba(255,255,255,0.15)" }} />;
}

function StepDarkDot({
  active,
  current,
  label,
}: {
  active: boolean;
  current: boolean;
  label: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <div
        className={[
          "h-6 w-6 rounded-full text-xs font-semibold grid place-items-center border",
          current
            ? "bg-white text-black border-white/80"
            : active
            ? "bg-white/15 text-white border-white/30"
            : "bg-white/5 text-white/60 border-white/20",
        ].join(" ")}
      >
        {label.slice(0, 1)}
      </div>
      <span className={current ? "text-sm text-white font-medium" : "text-sm text-white/70"}>
        {label}
      </span>
    </div>
  );
}
