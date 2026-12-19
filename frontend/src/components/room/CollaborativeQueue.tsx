import React, { useEffect, useState } from "react";
import {
  ArrowUpToLine,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { RoomQueueItem } from "../../services/listenTogether";
import { Track } from "../../types/music";

const PAGE_SIZE = 10;

interface CollaborativeQueueProps {
  items: RoomQueueItem[];
  isId: boolean;
  onPlayItem: (track: Track) => void;
  onAddSong: () => void;
  onSaveBlend: () => void;
  onMoveTop: (index: number) => void;
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
  onReplace: (index: number) => void;
  onRemove: (index: number) => void;
}

const CollaborativeQueueInner: React.FC<CollaborativeQueueProps> = ({
  items,
  isId,
  onPlayItem,
  onAddSong,
  onSaveBlend,
  onMoveTop,
  onMoveUp,
  onMoveDown,
  onReplace,
  onRemove,
}) => {
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));

  useEffect(() => {
    if (page >= totalPages) {
      setPage(Math.max(0, totalPages - 1));
    }
  }, [items.length, page, totalPages]);

  const start = page * PAGE_SIZE;
  const pageItems = items.slice(start, start + PAGE_SIZE);

  return (
    <div
      className="p-4 sm:p-5 rounded-3xl border space-y-3 melodra-glass"
      style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
            {isId ? "Antrean Kolaborasi" : "Collaborative Queue"} ({items.length})
          </h3>
          <p className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
            {isId ? "Urutkan, ganti, atau hapus lagu · 10/halaman" : "Reorder, swap, or remove · 10/page"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSaveBlend}
            className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-full border text-xs font-semibold cursor-pointer"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
          >
            <Sparkles size={13} />
            <span>{isId ? "Simpan Blend" : "Save Blend"}</span>
          </button>
          <button
            type="button"
            onClick={onAddSong}
            className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-full text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            <Plus size={14} />
            <span>{isId ? "Tambah Lagu" : "Add Song"}</span>
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-xs py-6 text-center" style={{ color: "var(--text-secondary)" }}>
          {isId ? "Belum ada lagu di antrean ruang. Tekan Tambah Lagu!" : "Queue is empty. Tap Add Song!"}
        </p>
      ) : (
        <div className="space-y-2">
          {pageItems.map((item, offset) => {
            const idx = start + offset;
            return (
              <div
                key={item.id}
                className="p-2.5 rounded-2xl border flex items-center gap-2.5"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)" }}
              >
                <button
                  type="button"
                  onClick={() => onPlayItem(item.track)}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <span className="text-[11px] font-mono w-5 text-center shrink-0" style={{ color: "var(--text-secondary)" }}>
                    {idx + 1}
                  </span>
                  <img
                    src={item.track.cover}
                    alt={item.track.title}
                    className="w-10 h-10 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                      {item.track.title}
                    </p>
                    <p className="text-[11px] truncate" style={{ color: "var(--text-secondary)" }}>
                      {item.track.artist} · {isId ? `Oleh ${item.addedBy}` : `By ${item.addedBy}`}
                    </p>
                  </div>
                </button>

                {/* Per-song controls */}
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onMoveTop(idx)}
                    disabled={idx === 0}
                    title={isId ? "Putar Duluan" : "Move to Top"}
                    aria-label={isId ? "Putar duluan" : "Move to top"}
                    className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-30"
                    style={{ color: "var(--accent)" }}
                  >
                    <ArrowUpToLine size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveUp(idx)}
                    disabled={idx === 0}
                    aria-label={isId ? "Naikkan" : "Move up"}
                    className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-30"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    <ChevronUp size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveDown(idx)}
                    disabled={idx === items.length - 1}
                    aria-label={isId ? "Turunkan" : "Move down"}
                    className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-30"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    <ChevronDown size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onReplace(idx)}
                    title={isId ? "Ganti lagu" : "Swap song"}
                    aria-label={isId ? "Ganti lagu" : "Swap song"}
                    className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    <RefreshCw size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(idx)}
                    title={isId ? "Hapus lagu" : "Remove song"}
                    aria-label={isId ? "Hapus lagu" : "Remove song"}
                    className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                    style={{ color: "#e5484d" }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Minimal 10-item Pagination (< 1 / 2 >) */}
      {totalPages > 1 && (
        <div className="pt-1 flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            aria-label={isId ? "Halaman sebelumnya" : "Previous page"}
            className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer disabled:opacity-35"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
          >
            <ChevronLeft size={15} />
          </button>
          <span className="text-xs font-mono font-semibold" style={{ color: "var(--text-secondary)" }}>
            {page + 1} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages - 1}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            aria-label={isId ? "Halaman berikutnya" : "Next page"}
            className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer disabled:opacity-35"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
          >
            <ChevronRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
};

export const CollaborativeQueue = React.memo(CollaborativeQueueInner);
