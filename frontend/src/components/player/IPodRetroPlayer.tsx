import React, { useState } from "react";
import { motion } from "framer-motion";
import { BatteryCharging, Heart, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { FORMAT_DURATION } from "../../data/constants";
import { Track } from "../../types/music";

interface IPodRetroPlayerProps {
  track: Track;
  isPlaying: boolean;
  isLiked: boolean;
  currentTime: number;
  duration: number;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (seconds: number) => void;
  onToggleLike: () => void;
  onOpenLyrics: () => void;
}

export const IPodRetroPlayer: React.FC<IPodRetroPlayerProps> = ({
  track,
  isPlaying,
  isLiked,
  currentTime,
  duration,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleLike,
  onOpenLyrics,
}) => {
  const [chassis, setChassis] = useState<"silver" | "matte-black">("silver");
  const safeDur = duration > 0 ? duration : track.duration || 1;
  const pct = Math.max(0, Math.min(100, (currentTime / safeDur) * 100));

  const isSilver = chassis === "silver";
  const bodyBg = isSilver
    ? "linear-gradient(160deg, #E7E9ED 0%, #CFD3DA 45%, #B8BEC8 100%)"
    : "linear-gradient(160deg, #2E2F34 0%, #1C1D21 50%, #121316 100%)";
  const wheelBg = isSilver ? "#F5F6F8" : "#27282E";
  const wheelInk = isSilver ? "#5A606B" : "#B8BDC7";

  return (
    <div className="w-full h-full flex flex-col items-center justify-center px-5 py-2 select-none">
      {/* Classic iPod Body */}
      <div
        className="w-full max-w-[310px] rounded-[34px] p-4 border shadow-2xl flex flex-col gap-5"
        style={{
          background: bodyBg,
          borderColor: isSilver ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.14)",
          boxShadow: isSilver
            ? "0 24px 60px rgba(0,0,0,0.28), inset 0 2px 4px rgba(255,255,255,0.9)"
            : "0 24px 60px rgba(0,0,0,0.55), inset 0 1px 2px rgba(255,255,255,0.18)",
        }}
      >
        {/* Top LCD Screen */}
        <div
          className="rounded-xl overflow-hidden border-[3px] flex flex-col"
          style={{
            borderColor: isSilver ? "#2B2D32" : "#0A0B0E",
            backgroundColor: "#F3F5F7",
            color: "#1B1D21",
          }}
        >
          {/* Mini LCD Status Bar */}
          <div
            className="flex items-center justify-between px-2.5 py-1 text-[10px] font-bold border-b"
            style={{
              background: "linear-gradient(180deg, #FFFFFF 0%, #D9DDE4 100%)",
              borderColor: "#BCC2CC",
            }}
          >
            <button
              type="button"
              onClick={() => setChassis((c) => (c === "silver" ? "matte-black" : "silver"))}
              className="cursor-pointer hover:opacity-70"
              title="Ganti warna bodi"
            >
              Sedang Diputar
            </button>
            <div className="flex items-center gap-1.5">
              {isPlaying ? <Play size={10} fill="#1B1D21" /> : <Pause size={10} fill="#1B1D21" />}
              <BatteryCharging size={12} className="text-emerald-600" />
            </div>
          </div>

          {/* LCD Content: Cover Left + Meta Right */}
          <div className="p-3 flex items-center gap-3">
            <div className="w-[88px] h-[88px] rounded-md overflow-hidden border border-black/15 shrink-0 shadow-sm bg-neutral-200">
              <img src={track.cover} alt={track.title} className="w-full h-full object-cover" />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-xs font-extrabold leading-tight line-clamp-2 text-[#111317]">
                {track.title}
              </p>
              <p className="text-[11px] font-medium truncate text-[#4D5360]">{track.artist}</p>
              <p className="text-[10px] truncate text-[#6F7685]">{track.album || "Melodra"}</p>
              {isLiked && (
                <div className="pt-0.5 inline-flex items-center gap-1 text-[9px] font-bold text-rose-600">
                  <Heart size={9} fill="currentColor" /> Disukai
                </div>
              )}
            </div>
          </div>

          {/* Retro Blue LCD Progress Bar */}
          <div className="px-3 pb-2.5 space-y-1">
            <input
              type="range"
              min={0}
              max={safeDur}
              value={Math.min(currentTime, safeDur)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Posisi lagu"
              className="w-full h-2 appearance-none rounded-sm overflow-hidden cursor-pointer bg-[#DCE1E8]"
              style={{
                background: `linear-gradient(90deg, #3B82F6 0%, #60A5FA ${pct}%, #DCE1E8 ${pct}%)`,
              }}
            />
            <div className="flex items-center justify-between text-[9px] font-mono font-bold text-[#4D5360]">
              <span>{FORMAT_DURATION(currentTime)}</span>
              <span>-{FORMAT_DURATION(Math.max(0, safeDur - currentTime))}</span>
            </div>
          </div>
        </div>

        {/* Interactive Click Wheel */}
        <div className="flex items-center justify-center py-1">
          <div
            className="relative w-48 h-48 rounded-full shadow-inner border flex items-center justify-center"
            style={{
              backgroundColor: wheelBg,
              borderColor: isSilver ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.08)",
              boxShadow: isSilver
                ? "inset 0 2px 8px rgba(0,0,0,0.09), 0 4px 14px rgba(0,0,0,0.08)"
                : "inset 0 2px 8px rgba(0,0,0,0.45), 0 4px 14px rgba(0,0,0,0.28)",
            }}
          >
            {/* Top: MENU -> Open Lyrics */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={onOpenLyrics}
              aria-label="Menu Lirik"
              className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1.5 text-[11px] font-extrabold tracking-widest cursor-pointer"
              style={{ color: wheelInk }}
            >
              MENU
            </motion.button>

            {/* Left: Prev */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={onPrev}
              aria-label="Lagu sebelumnya"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"
              style={{ color: wheelInk }}
            >
              <SkipBack size={18} fill="currentColor" />
            </motion.button>

            {/* Right: Next */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={onNext}
              aria-label="Lagu berikutnya"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"
              style={{ color: wheelInk }}
            >
              <SkipForward size={18} fill="currentColor" />
            </motion.button>

            {/* Bottom: Play/Pause */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={onTogglePlay}
              aria-label={isPlaying ? "Jeda" : "Putar"}
              className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-12 h-11 rounded-full flex items-center justify-center cursor-pointer"
              style={{ color: wheelInk }}
            >
              {isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
            </motion.button>

            {/* Center OK Button: Toggle Like (double/single tap feedback) */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={onToggleLike}
              aria-label="Suka / OK"
              className="w-[70px] h-[70px] rounded-full border shadow-sm flex items-center justify-center cursor-pointer text-[11px] font-bold"
              style={{
                background: isSilver
                  ? "linear-gradient(155deg, #DDE0E6 0%, #C5CAD3 100%)"
                  : "linear-gradient(155deg, #1E1F24 0%, #141518 100%)",
                borderColor: isSilver ? "rgba(255,255,255,0.65)" : "rgba(255,255,255,0.08)",
                color: isLiked ? "#EF4444" : wheelInk,
              }}
            >
              {isLiked ? <Heart size={18} fill="currentColor" /> : "OK"}
            </motion.button>
          </div>
        </div>
      </div>

      <p className="mt-2.5 text-[10px] font-medium opacity-65" style={{ color: "var(--text-secondary)" }}>
        Tap MENU untuk lirik · OK untuk suka · Tap label atas ganti warna
      </p>
    </div>
  );
};
