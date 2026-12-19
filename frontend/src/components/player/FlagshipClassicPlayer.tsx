import React from "react";
import { motion } from "framer-motion";
import { Track } from "../../types/music";

interface FlagshipClassicPlayerProps {
  track: Track;
  isPlaying: boolean;
  activeLyric: string;
}

/**
 * Gaya Flagship Klasik: cover persegi editorial proporsional dengan ambient glow lembut dari cover.
 */
export const FlagshipClassicPlayer: React.FC<FlagshipClassicPlayerProps> = ({
  track,
  isPlaying,
  activeLyric,
}) => {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center px-6 py-4 select-none relative overflow-hidden">
      {/* Subtle ambient glow derived from cover art */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none flex items-center justify-center"
      >
        <img
          src={track.cover}
          alt=""
          className={`w-[85%] max-w-[360px] aspect-square object-cover rounded-full blur-[72px] transition-transform duration-700 ${
            isPlaying ? "opacity-45 scale-105" : "opacity-25 scale-95"
          }`}
        />
      </div>

      <motion.div
        animate={{ scale: isPlaying ? 1 : 0.94 }}
        transition={{ type: "spring", stiffness: 260, damping: 24 }}
        className="relative z-10 w-full max-w-[310px] aspect-square rounded-[28px] overflow-hidden border shadow-2xl"
        style={{
          borderColor: "var(--border)",
          boxShadow: "0 26px 65px rgba(0,0,0,0.42)",
        }}
      >
        <motion.img
          layoutId="melodra-active-artwork"
          src={track.cover}
          alt={track.title}
          className="w-full h-full object-cover"
        />
      </motion.div>

      {activeLyric && (
        <p
          className="relative z-10 mt-5 max-w-xs text-center text-sm font-medium line-clamp-2 opacity-80"
          style={{ color: "var(--text-primary)" }}
        >
          {activeLyric}
        </p>
      )}
    </div>
  );
};
