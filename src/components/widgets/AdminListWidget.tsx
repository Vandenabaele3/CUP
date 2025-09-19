import React, { useMemo, useState } from "react";

export type AdminRow = {
  id: string;
  text: string;
  created?: string;
  status?: string;
};

type Props = {
  initialItems?: AdminRow[];
  items?: AdminRow[];
  itemsPerPage?: number;
  onAdd?: () => void;
  onEdit?: (row: AdminRow) => void;
  onDelete?: (row: AdminRow) => void;
};

const AdminListWidget: React.FC<Props> = ({
  initialItems,
  items,
  itemsPerPage = 10,
  onAdd,
  onEdit,
  onDelete,
}) => {
  const source = useMemo<AdminRow[]>(
    () => (initialItems ?? items ?? []),
    [initialItems, items]
  );

  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = itemsPerPage;

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return source;
    return source.filter(
      (r) =>
        r.text.toLowerCase().includes(term) ||
        (r.status ?? "").toLowerCase().includes(term) ||
        (r.created ?? "").toLowerCase().includes(term)
    );
  }, [q, source]);

  const total = filtered.length;
  const maxPage = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, maxPage);
  const start = (safePage - 1) * pageSize;
  const rows = filtered.slice(start, start + pageSize);

  return (
    <div className="w-full">
      <div className="flex items-center gap-2 mb-3">
        <input
          className="w-full rounded-md border border-white/20 bg-black/20 px-3 py-2 outline-none"
          placeholder="Zoeken…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        {/* Groen + */}
        <button
          type="button"
          onClick={onAdd}
          title="Toevoegen"
          className="rounded-md px-3 py-2 border border-emerald-600 text-emerald-600 hover:bg-emerald-600/10"
        >
          +
        </button>
      </div>

      <div className="rounded-lg overflow-hidden border border-white/10">
        <table className="w-full text-sm">
          <thead className="bg-white/5">
            <tr>
              <th className="text-left px-3 py-2 w-24">ID</th>
              <th className="text-left px-3 py-2">Titel</th>
              <th className="text-left px-3 py-2 w-36">Aangemaakt</th>
              <th className="text-left px-3 py-2 w-28">Status</th>
              <th className="text-right px-3 py-2 w-28">Acties</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="odd:bg-white/0 even:bg-white/5">
                <td className="px-3 py-2">{r.id}</td>
                <td className="px-3 py-2">{r.text}</td>
                <td className="px-3 py-2">{r.created ?? "-"}</td>
                <td className="px-3 py-2">{r.status ?? "-"}</td>
                <td className="px-3 py-2">
                  <div className="flex justify-end items-center gap-2">
                    {/* Blauwe pen */}
                    <button
                      type="button"
                      title="Bewerken"
                      onClick={() => onEdit?.(r)}
                      className="rounded-md px-2 py-1 border border-blue-600 text-blue-600 hover:bg-blue-600/10"
                    >
                      ✎
                    </button>
                    {/* Rode vuilbak */}
                    <button
                      type="button"
                      title="Verwijderen"
                      onClick={() => onDelete?.(r)}
                      className="rounded-md px-2 py-1 border border-red-600 text-red-600 hover:bg-red-600/10"
                    >
                      🗑
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td className="px-3 py-6 text-center opacity-70" colSpan={5}>
                  Geen resultaten.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between mt-3 text-sm">
        <span className="opacity-70">
          {total} resultaten, pagina {safePage} / {maxPage}
        </span>
        <div className="flex items-center gap-2">
          <button
            className="rounded-md px-2 py-1 border border-white/20 hover:bg-white/10 disabled:opacity-40"
            onClick={() => setPage(1)}
            disabled={safePage === 1}
          >
            «
          </button>
          <button
            className="rounded-md px-2 py-1 border border-white/20 hover:bg-white/10 disabled:opacity-40"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={safePage === 1}
          >
            Vorige
          </button>
          <button
            className="rounded-md px-2 py-1 border border-white/20 hover:bg-white/10 disabled:opacity-40"
            onClick={() => setPage((p) => Math.min(maxPage, p + 1))}
            disabled={safePage === maxPage}
          >
            Volgende
          </button>
          <button
            className="rounded-md px-2 py-1 border border-white/20 hover:bg-white/10 disabled:opacity-40"
            onClick={() => setPage(maxPage)}
            disabled={safePage === maxPage}
          >
            »
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminListWidget;
