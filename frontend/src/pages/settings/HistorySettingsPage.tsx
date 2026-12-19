import React, { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useMelodra } from "../../store/useMelodraStore";
import { PlayHistoryEntry } from "../../types/music";
import { ModalSheet } from "../../components/common/ModalSheet";
import { EmptyState } from "../../components/common/StateViews";
import { SettingsLayout } from "./SettingsLayout";

function formatRelativeTime(iso: string, isId: boolean): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return isId ? "Baru saja" : "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return isId ? `${mins} menit lalu` : `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return isId ? `${hours} jam lalu` : `${hours}h ago`;
  return new Intl.DateTimeFormat(isId ? "id-ID" : "en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

export const HistorySettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { history, playTrackWithSmartQueue, removeHistoryItem, clearPlayHistory, settings } =
    useMelodra();
  const isId = settings.language === "id";
  const [confirmOpen, setConfirmOpen] = useState(false);

  const grouped = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);

    const sections: { label: string; items: PlayHistoryEntry[] }[] = [
      { label: isId ? "Hari Ini" : "Today", items: [] },
      { label: isId ? "Kemarin" : "Yesterday", items: [] },
      { label: isId ? "Lebih Lama" : "Earlier", items: [] },
    ];

    history.forEach((entry) => {
      const d = new Date(entry.playedAt);
      d.setHours(0, 0, 0, 0);
      if (d.getTime() === today.getTime()) sections[0].items.push(entry);
      else if (d.getTime() === yesterday.getTime()) sections[1].items.push(entry);
      else sections[2].items.push(entry);
    });

    return sections.filter((s) => s.items.length > 0);
  }, [history, isId]);

  return (
    <SettingsLayout
      title={isId ? "Riwayat Putar" : "Listening History"}
      subtitle={isId ? `${history.length} putaran tersimpan` : `${history.length} recorded plays`}
    >
      {history.length === 0 ? (
        <EmptyState
          title={isId ? "Belum ada riwayat" : "No history yet"}
          description={
            isId
              ? "Lagu yang kamu putar akan muncul di sini dan digunakan untuk statistik Wrapped."
              : "Tracks you play will appear here and feed your Wrapped stats."
          }
          actionLabel={isId ? "Buka Beranda" : "Go Home"}
          onAction={() => navigate("/home")}
        />
      ) : (
        <>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="px-3.5 min-h-[38px] rounded-full border text-xs font-semibold cursor-pointer"
              style={{ borderColor: "var(--accent)", color: "var(--accent)", backgroundColor: "var(--surface)" }}
            >
              {isId ? "Hapus Semua Riwayat" : "Clear All History"}
            </button>
          </div>

          <div className="space-y-6">
            {grouped.map((section) => (
              <section key={section.label} className="space-y-2">
                <h2
                  className="px-2 text-[11px] font-semibold uppercase tracking-widest"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {section.label}
                </h2>
                <div
                  className="rounded-2xl divide-y border overflow-hidden"
                  style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
                >
                  {section.items.map((entry) => (
                    <div
                      key={entry.playedAt}
                      className="flex items-center gap-3 px-3 py-2.5"
                      style={{ borderColor: "var(--border)" }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          void playTrackWithSmartQueue(entry.track);
                          navigate("/now-playing");
                        }}
                        className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <img
                          src={entry.track.cover}
                          alt={entry.track.title}
                          className="w-11 h-11 rounded-lg object-cover shrink-0 border"
                          style={{ borderColor: "var(--border)" }}
                          loading="lazy"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                            {entry.track.title}
                          </p>
                          <p className="text-xs truncate mt-0.5" style={{ color: "var(--text-secondary)" }}>
                            {entry.track.artist} · {formatRelativeTime(entry.playedAt, isId)}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => removeHistoryItem(entry.playedAt)}
                        aria-label="Hapus item riwayat"
                        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}

      <ModalSheet
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={isId ? "Hapus Semua Riwayat" : "Clear All History"}
      >
        <p className="text-sm mb-5" style={{ color: "var(--text-secondary)" }}>
          {isId
            ? "Seluruh riwayat putar lokal dan data Wrapped akan dihapus dari perangkat ini."
            : "All local listening history and Wrapped data will be cleared from this device."}
        </p>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmOpen(false)}
            className="flex-1 min-h-[44px] rounded-lg border text-sm font-medium cursor-pointer"
            style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}
          >
            {isId ? "Batal" : "Cancel"}
          </button>
          <button
            type="button"
            onClick={() => {
              clearPlayHistory();
              setConfirmOpen(false);
            }}
            className="flex-1 min-h-[44px] rounded-lg text-sm font-semibold cursor-pointer"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            {isId ? "Ya, Hapus" : "Yes, Clear"}
          </button>
        </div>
      </ModalSheet>
    </SettingsLayout>
  );
};
