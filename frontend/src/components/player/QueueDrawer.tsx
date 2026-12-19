import React, { useEffect } from "react";
import { AnimatePresence, motion, Reorder } from "framer-motion";
import { ChevronDown, Clock, GripVertical, ListEnd, Repeat, Shuffle } from "lucide-react";
import { FORMAT_DURATION } from "../../data/constants";
import { useMelodra } from "../../store/useMelodraStore";
import { ArrowDownIcon, ArrowUpIcon, CloseIcon, TrashIcon } from "../common/Icons";

interface QueueDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const QueueDrawer: React.FC<QueueDrawerProps> = ({ open, onClose }) => {
  const {
    queue,
    currentTrack,
    shuffle,
    repeat,
    sleepTimer,
    toggleShuffle,
    cycleRepeat,
    setSleepTimer,
    playTrack,
    moveQueueItem,
    reorderQueue,
    addToQueueNext,
    removeFromQueue,
    settings,
  } = useMelodra();
  const isId = settings.language === "id";

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const queueContent = (
    <>
      <header
        className="px-4 sm:px-5 h-16 border-b flex items-center justify-between gap-3 shrink-0"
        style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
      >
        <div>
          <h2 className="font-display text-lg font-bold leading-tight" style={{ color: "var(--text-primary)" }}>
            {isId ? "Antrean Lagu" : "Up Next"}
          </h2>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            {queue.length} {isId ? "lagu · seret untuk atur urutan" : "tracks · drag to reorder"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={isId ? "Tutup antrean" : "Close queue"}
          className="w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
          style={{ borderColor: "var(--border)", color: "var(--text-primary)", backgroundColor: "var(--bg)" }}
        >
          <CloseIcon size={17} />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-3.5 py-3.5 w-full">
        {queue.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-16 px-4">
            <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              {isId ? "Antrean masih kosong" : "Your queue is empty"}
            </p>
            <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
              {isId
                ? "Tambahkan lagu dari menu titik tiga untuk diputar berikutnya."
                : "Add tracks from the track menu to line them up."}
            </p>
          </div>
        ) : (
          <Reorder.Group
            axis="y"
            values={queue}
            onReorder={reorderQueue}
            className="flex flex-col gap-2"
          >
            {queue.map((track, idx) => {
              const isCurrent = currentTrack?.id === track.id;
              return (
                <Reorder.Item
                  key={track.id}
                  value={track}
                  className="flex items-center gap-2 p-2 rounded-xl border select-none touch-none"
                  style={{
                    borderColor: isCurrent ? "var(--accent)" : "var(--border)",
                    backgroundColor: isCurrent ? "var(--surface-raised)" : "var(--bg)",
                  }}
                >
                  <span
                    className="w-6 h-8 flex items-center justify-center shrink-0 cursor-grab active:cursor-grabbing"
                    style={{ color: "var(--text-secondary)" }}
                    aria-label="Seret urutan"
                  >
                    <GripVertical size={15} />
                  </span>
                  <button
                    type="button"
                    onClick={() => void playTrack(track)}
                    className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <img
                      src={track.cover}
                      alt={track.album || track.title}
                      className="w-10 h-10 rounded-lg object-cover shrink-0 border pointer-events-none"
                      style={{ borderColor: "var(--border)" }}
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className="text-xs font-semibold truncate"
                        style={{ color: isCurrent ? "var(--accent)" : "var(--text-primary)" }}
                      >
                        {track.title}
                      </p>
                      <p className="text-[11px] truncate" style={{ color: "var(--text-secondary)" }}>
                        {track.artist}
                        {track.duration > 0 ? ` · ${FORMAT_DURATION(track.duration)}` : ""}
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {!isCurrent && (
                      <button
                        type="button"
                        onClick={() => addToQueueNext(track)}
                        aria-label={isId ? "Putar selanjutnya" : "Play next"}
                        title={isId ? "Putar selanjutnya" : "Play next"}
                        className="w-7 h-7 rounded-md flex items-center justify-center cursor-pointer"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        <ListEnd size={13} />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveQueueItem(idx, idx - 1)}
                      aria-label="Pindah ke atas"
                      className="w-6 h-7 rounded-md flex items-center justify-center disabled:opacity-25 cursor-pointer"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <ArrowUpIcon size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === queue.length - 1}
                      onClick={() => moveQueueItem(idx, idx + 1)}
                      aria-label="Pindah ke bawah"
                      className="w-6 h-7 rounded-md flex items-center justify-center disabled:opacity-25 cursor-pointer"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <ArrowDownIcon size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFromQueue(idx)}
                      aria-label="Hapus dari antrean"
                      className="w-6 h-7 rounded-md flex items-center justify-center cursor-pointer"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <TrashIcon size={13} />
                    </button>
                  </div>
                </Reorder.Item>
              );
            })}
          </Reorder.Group>
        )}
      </div>

      {/* Floating bottom control pill bar inside Queue (Sleep Timer, Shuffle, Repeat, Collapse) */}
      <div
        className="px-4 py-3 border-t shrink-0 flex items-center justify-center"
        style={{
          borderColor: "var(--border)",
          backgroundColor: "var(--surface)",
          paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom, 0px))",
        }}
      >
        <div
          className="inline-flex items-center gap-1.5 p-1.5 rounded-full border melodra-glass"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)" }}
        >
          <button
            type="button"
            onClick={() => setSleepTimer(sleepTimer.mode === "off" ? 30 : "off")}
            title="Sleep Timer"
            aria-label="Sleep Timer"
            className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
            style={{ color: sleepTimer.mode !== "off" ? "var(--accent)" : "var(--text-secondary)" }}
          >
            <Clock size={16} />
          </button>
          <button
            type="button"
            onClick={toggleShuffle}
            title="Shuffle"
            aria-label="Shuffle"
            className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
            style={{ color: shuffle ? "var(--accent)" : "var(--text-secondary)" }}
          >
            <Shuffle size={16} />
          </button>
          <button
            type="button"
            onClick={cycleRepeat}
            title={`Repeat: ${repeat}`}
            aria-label="Repeat"
            className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
            style={{ color: repeat !== "off" ? "var(--accent)" : "var(--text-secondary)" }}
          >
            <Repeat size={16} />
          </button>
          <button
            type="button"
            onClick={onClose}
            title={isId ? "Tutup Antrean" : "Collapse Queue"}
            aria-label={isId ? "Tutup Antrean" : "Collapse Queue"}
            className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
            style={{ backgroundColor: "var(--surface-raised)", color: "var(--text-primary)" }}
          >
            <ChevronDown size={18} />
          </button>
        </div>
      </div>
    </>
  );

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="queue-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="hidden lg:block fixed inset-0 z-[58] bg-black/45"
          />

          <motion.aside
            key="queue-desktop-drawer"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
            className="hidden lg:flex fixed right-0 top-0 h-[100dvh] w-[380px] max-w-[92vw] z-[60] flex-col border-l melodra-glass"
            style={{
              backgroundColor: "var(--modal-bg, var(--surface))",
              borderColor: "var(--border)",
              boxShadow: "-12px 0 36px rgba(0,0,0,0.32)",
            }}
            role="dialog"
            aria-modal="true"
            aria-label={isId ? "Antrean Lagu" : "Up Next Queue"}
          >
            {queueContent}
          </motion.aside>

          <motion.div
            key="queue-mobile-fullscreen"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 330, damping: 34 }}
            className="lg:hidden fixed inset-0 z-[60] h-[100dvh] w-full flex flex-col"
            style={{
              backgroundColor: "var(--bg)",
              paddingTop: "env(safe-area-inset-top, 0px)",
              paddingBottom: "env(safe-area-inset-bottom, 0px)",
            }}
            role="dialog"
            aria-modal="true"
            aria-label={isId ? "Antrean Lagu" : "Up Next Queue"}
          >
            {queueContent}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
