import React from "react";
import { motion } from "framer-motion";
import { FORMAT_DURATION } from "../../data/constants";
import { useMelodra } from "../../store/useMelodraStore";
import { Track } from "../../types/music";
import { HeartIcon, PauseIcon, PlayIcon } from "./Icons";

interface TrackRowProps {
  track: Track;
  index?: number;
  queueContext?: Track[];
  onOpenNowPlaying?: () => void;
  showDuration?: boolean;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  index,
  queueContext,
  onOpenNowPlaying,
  showDuration = true,
}) => {
  const { currentTrack, isPlaying, playTrack, togglePlay, isLiked, toggleLike } = useMelodra();
  const active = currentTrack?.id === track.id;
  const liked = isLiked(track.id);

  const handlePrimary = () => {
    if (active) {
      togglePlay();
    } else {
      void playTrack(track, queueContext);
      onOpenNowPlaying?.();
    }
  };

  return (
    <motion.div
      whileTap={{ scale: 0.99 }}
      className="group flex items-center gap-3 px-2 py-2 rounded-lg transition-colors"
      style={{
        backgroundColor: active ? "var(--surface-raised)" : "transparent",
      }}
    >
      <button
        type="button"
        onClick={handlePrimary}
        className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer min-h-[44px]"
        aria-label={`${active && isPlaying ? "Jeda" : "Putar"} ${track.title} oleh ${track.artist}`}
      >
        {typeof index === "number" && (
          <span
            className="w-5 text-xs tabular-nums text-right shrink-0 hidden sm:inline"
            style={{ color: active ? "var(--accent)" : "var(--text-secondary)" }}
          >
            {index + 1}
          </span>
        )}
        <div
          className="relative w-12 h-12 rounded-md overflow-hidden shrink-0 border"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
        >
          {track.cover ? (
            <img src={track.cover} alt={track.album || track.title} className="w-full h-full object-cover" loading="lazy" />
          ) : null}
          <div
            className="absolute inset-0 flex items-center justify-center transition-opacity"
            style={{
              backgroundColor: active ? "rgba(17,17,16,0.58)" : "rgba(17,17,16,0.45)",
              opacity: active ? 1 : 0,
            }}
          >
            {active && isPlaying ? (
              <PauseIcon size={16} className="text-white" />
            ) : (
              <PlayIcon size={16} className="text-white" />
            )}
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <p
            className="text-sm font-medium truncate"
            style={{ color: active ? "var(--accent)" : "var(--text-primary)" }}
          >
            {track.title}
          </p>
          <p className="text-xs truncate mt-0.5" style={{ color: "var(--text-secondary)" }}>
            {track.artist}
          </p>
        </div>
      </button>

      {showDuration && track.duration > 0 && (
        <span
          className="text-xs tabular-nums shrink-0 hidden sm:inline"
          style={{ color: "var(--text-secondary)" }}
        >
          {FORMAT_DURATION(track.duration)}
        </span>
      )}

      <button
        type="button"
        onClick={() => toggleLike(track)}
        aria-label={liked ? "Hapus dari Disukai" : "Simpan ke Disukai"}
        className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
        style={{ color: liked ? "var(--accent)" : "var(--text-secondary)" }}
      >
        <HeartIcon size={18} filled={liked} />
      </button>
    </motion.div>
  );
};
