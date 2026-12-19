import React from "react";
import { motion } from "framer-motion";
import { ListMusic, Play, Sparkles } from "lucide-react";
import { Playlist } from "../../types/music";

interface BlendPreviewCardProps {
  playlist: Playlist;
  participantCount: number;
  isId: boolean;
  onOpen: () => void;
  onPlayAll: () => void;
}

/**
 * Menampilkan tepat 1 kartu Grid Playlist Blend (cover 2x2) di bawah antrean kolaborasi.
 */
const BlendPreviewCardInner: React.FC<BlendPreviewCardProps> = ({
  playlist,
  participantCount,
  isId,
  onOpen,
  onPlayAll,
}) => {
  const covers = Array.from(
    new Set(playlist.tracks.map((t) => t.cover).filter(Boolean))
  ).slice(0, 4);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="p-4 rounded-3xl border flex items-center gap-4 melodra-glass"
      style={{ borderColor: "var(--accent)", backgroundColor: "var(--surface)" }}
    >
      <button
        type="button"
        onClick={onOpen}
        className="w-20 h-20 rounded-2xl overflow-hidden border shrink-0 grid grid-cols-2 grid-rows-2 bg-black/20 cursor-pointer"
        style={{ borderColor: "var(--border)" }}
        aria-label={`Buka ${playlist.name}`}
      >
        {covers.length >= 4 ? (
          covers.map((src, i) => (
            <img key={i} src={src} alt="" className="w-full h-full object-cover" />
          ))
        ) : covers.length > 0 ? (
          <img src={covers[0]} alt="" className="col-span-2 row-span-2 w-full h-full object-cover" />
        ) : (
          <div className="col-span-2 row-span-2 flex items-center justify-center">
            <ListMusic size={24} style={{ color: "var(--text-secondary)" }} />
          </div>
        )}
      </button>

      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left cursor-pointer space-y-1">
        <div
          className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider"
          style={{ color: "var(--accent)" }}
        >
          <Sparkles size={11} />
          <span>{isId ? "Playlist Blend Tersimpan" : "Saved Blend Playlist"}</span>
        </div>
        <p className="font-display text-base font-bold truncate" style={{ color: "var(--text-primary)" }}>
          {playlist.name}
        </p>
        <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
          {playlist.tracks.length} {isId ? "lagu" : "tracks"} · {participantCount}{" "}
          {isId ? "peserta" : "listeners"}
        </p>
      </button>

      <motion.button
        type="button"
        whileTap={{ scale: 0.9 }}
        onClick={onPlayAll}
        aria-label={isId ? "Putar Blend" : "Play Blend"}
        className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 cursor-pointer shadow-md"
        style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
      >
        <Play size={16} fill="currentColor" />
      </motion.button>
    </motion.div>
  );
};

export const BlendPreviewCard = React.memo(BlendPreviewCardInner);
