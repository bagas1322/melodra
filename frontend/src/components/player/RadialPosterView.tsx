import React, { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Heart, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { webAudioEnhancer } from "../../services/audioEnhancer";
import { Track } from "../../types/music";

interface RadialPosterViewProps {
  track: Track;
  isPlaying: boolean;
  isLiked: boolean;
  activeLyric: string;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleLike: () => void;
  onDoubleTapLyric: (text: string) => void;
}

export const RadialPosterView: React.FC<RadialPosterViewProps> = ({
  track,
  isPlaying,
  isLiked,
  activeLyric,
  onTogglePlay,
  onPrev,
  onNext,
  onToggleLike,
  onDoubleTapLyric,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    let raf = 0;
    let phase = 0;
    const bars = 44;

    const draw = () => {
      const w = canvas.clientWidth || 360;
      const h = canvas.clientHeight || 160;
      ctx.clearRect(0, 0, w, h);

      // Draw ticks hugging the exact elliptical bottom edge of the full-bleed cover.
      const cx = w / 2;
      const cy = 0;
      const rx = w * 0.56;
      const ry = Math.min(w * 0.28, h * 0.68);
      const freq = webAudioEnhancer.getFrequencyData(bars);
      const hasRealSignal = freq.some((v) => v > 0.02);

      phase += isPlaying ? 0.052 : 0.008;

      for (let i = 0; i < bars; i++) {
        // Angle sweeps across bottom arc from ~15 deg to ~165 deg.
        const t = i / (bars - 1);
        const angle = (0.12 + t * 0.76) * Math.PI;
        const val = hasRealSignal
          ? freq[i]
          : isPlaying
            ? 0.22 +
              0.58 *
                Math.abs(Math.sin(phase + i * 0.29)) *
                Math.abs(Math.cos(phase * 0.63 - i * 0.17))
            : 0.14;
        const len = 8 + val * 28;

        const x1 = cx + Math.cos(angle) * rx;
        const y1 = cy + Math.sin(angle) * ry;
        const nx = Math.cos(angle) / rx;
        const ny = Math.sin(angle) / ry;
        const nLen = Math.hypot(nx, ny) || 1;
        const x2 = x1 + (nx / nLen) * len;
        const y2 = y1 + (ny / nLen) * len;

        ctx.strokeStyle =
          val > 0.58
            ? "var(--accent)"
            : val > 0.32
              ? "rgba(255,255,255,0.88)"
              : "rgba(255,255,255,0.42)";
        if (ctx.strokeStyle === "var(--accent)") {
          ctx.strokeStyle = getComputedStyle(document.documentElement)
            .getPropertyValue("--accent")
            .trim() || "#c7ff41";
        }
        ctx.lineWidth = 2.6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      raf = window.requestAnimationFrame(draw);
    };

    raf = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [isPlaying]);

  return (
    <div className="relative w-full h-full flex flex-col justify-between overflow-hidden select-none">
      {/* Subtle full-bleed ambient tint from cover behind bottom section */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <img
          src={track.cover}
          alt=""
          className="w-full h-full object-cover scale-125 blur-3xl opacity-30"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(0,0,0,0.2) 0%, color-mix(in srgb, var(--bg) 82%, black) 62%, var(--bg) 100%)",
          }}
        />
      </div>

      {/* Edge-to-edge full-bleed cover (~54% height) with smooth semicircular bottom curve */}
      <div className="relative w-full shrink-0" style={{ height: "54dvh" }}>
        <div
          className="absolute inset-0 overflow-hidden shadow-2xl"
          style={{
            borderBottomLeftRadius: "56% 24%",
            borderBottomRightRadius: "56% 24%",
          }}
        >
          <motion.img
            layoutId="melodra-active-artwork"
            src={track.cover}
            alt={track.title}
            className="w-full h-full object-cover object-top"
          />
          <div
            className="absolute inset-x-0 top-0 h-28 pointer-events-none"
            style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.5) 0%, transparent 100%)" }}
          />
          <div
            className="absolute inset-x-0 bottom-0 h-24 pointer-events-none"
            style={{ background: "linear-gradient(0deg, rgba(0,0,0,0.5) 0%, transparent 100%)" }}
          />
        </div>

        {/* Radial ticks hugging the bottom curved edge */}
        <canvas
          ref={canvasRef}
          className="absolute inset-x-0 -bottom-10 w-full h-28 pointer-events-none z-10"
        />
      </div>

      {/* Editorial bottom split: large active lyric left + vertical transport right */}
      <div className="relative z-10 flex-1 min-h-0 flex items-end justify-between gap-4 px-5 pt-10 pb-2">
        <div className="flex-1 min-w-0 space-y-2 pb-1">
          <p
            className="text-[10px] font-bold uppercase tracking-[0.22em]"
            style={{ color: "var(--accent)" }}
          >
            Poster Radial
          </p>
          <button
            type="button"
            onDoubleClick={() => onDoubleTapLyric(activeLyric || track.title)}
            className="block w-full text-left font-display text-2xl sm:text-[1.75rem] font-bold leading-[1.18] line-clamp-3 cursor-pointer"
            style={{ color: "var(--text-primary)" }}
          >
            {activeLyric || track.title}
          </button>
          <div className="pt-0.5 min-w-0">
            <p className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
              {track.title}
            </p>
            <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
              {track.artist}
            </p>
          </div>
        </div>

        {/* Proportional vertical transport stack */}
        <div className="flex flex-col items-center gap-2.5 shrink-0 pb-1">
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={onToggleLike}
            aria-label="Suka"
            className="w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer backdrop-blur-md"
            style={{
              borderColor: "var(--border)",
              backgroundColor: "color-mix(in srgb, var(--surface) 78%, transparent)",
              color: isLiked ? "var(--accent)" : "var(--text-primary)",
            }}
          >
            <Heart size={16} fill={isLiked ? "currentColor" : "none"} />
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={onPrev}
            aria-label="Sebelumnya"
            className="w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer backdrop-blur-md"
            style={{
              borderColor: "var(--border)",
              backgroundColor: "color-mix(in srgb, var(--surface) 78%, transparent)",
              color: "var(--text-primary)",
            }}
          >
            <SkipBack size={16} />
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Jeda" : "Putar"}
            className="w-12 h-12 rounded-full flex items-center justify-center cursor-pointer shadow-lg"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={onNext}
            aria-label="Berikutnya"
            className="w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer backdrop-blur-md"
            style={{
              borderColor: "var(--border)",
              backgroundColor: "color-mix(in srgb, var(--surface) 78%, transparent)",
              color: "var(--text-primary)",
            }}
          >
            <SkipForward size={16} />
          </motion.button>
        </div>
      </div>
    </div>
  );
};
