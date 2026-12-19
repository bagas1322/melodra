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

    let raf = 0;
    let phase = 0;
    const bars = 48;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h * 0.48;
      const radius = Math.min(w, h) * 0.34;
      const freq = webAudioEnhancer.getFrequencyData(bars);
      const hasRealSignal = freq.some((v) => v > 0.02);

      phase += isPlaying ? 0.055 : 0.01;

      for (let i = 0; i < bars; i++) {
        const angle = (i / bars) * Math.PI * 2 - Math.PI / 2;
        const val = hasRealSignal
          ? freq[i]
          : isPlaying
            ? 0.25 + 0.55 * Math.abs(Math.sin(phase + i * 0.32)) * Math.abs(Math.cos(phase * 0.7 - i * 0.14))
            : 0.14;
        const len = 6 + val * 28;
        const x1 = cx + Math.cos(angle) * radius;
        const y1 = cy + Math.sin(angle) * radius;
        const x2 = cx + Math.cos(angle) * (radius + len);
        const y2 = cy + Math.sin(angle) * (radius + len);

        ctx.strokeStyle = val > 0.55 ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.52)";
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
    return () => window.cancelAnimationFrame(raf);
  }, [isPlaying]);

  return (
    <div className="relative flex-1 min-h-0 flex flex-col justify-between overflow-hidden rounded-3xl">
      {/* Top curved semi-circle cover + reactive radial tick visualizer */}
      <div className="relative w-full h-[54%] flex items-center justify-center overflow-hidden">
        <div
          className="absolute inset-x-[-18%] top-[-16%] bottom-4 overflow-hidden shadow-2xl border-b border-white/20"
          style={{ borderBottomLeftRadius: "50% 60%", borderBottomRightRadius: "50% 60%" }}
        >
          <img
            src={track.cover}
            alt={track.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-black/10 to-black/65" />
        </div>

        <canvas
          ref={canvasRef}
          width={320}
          height={320}
          className="relative z-10 w-60 h-60 sm:w-72 sm:h-72 pointer-events-none"
        />

        <div className="absolute z-20 w-28 h-28 sm:w-32 sm:h-32 rounded-full overflow-hidden border-2 border-white/75 shadow-2xl">
          <img
            src={track.cover}
            alt={track.album || track.title}
            className={`w-full h-full object-cover ${isPlaying ? "vinyl-disc-spin" : "vinyl-disc-spin vinyl-disc-paused"}`}
          />
        </div>
      </div>

      {/* Bottom split: focused lyric left + vertical transport controls right */}
      <div className="relative z-10 flex items-end justify-between gap-4 px-5 pb-4 pt-2 flex-1 min-h-0">
        <div className="flex-1 min-w-0 space-y-2 pb-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: "var(--accent)" }}>
            Poster Radial
          </p>
          <button
            type="button"
            onDoubleClick={() => onDoubleTapLyric(activeLyric || track.title)}
            className="block text-left font-display text-2xl sm:text-3xl font-bold leading-tight line-clamp-3 cursor-pointer"
            style={{ color: "var(--text-primary)" }}
          >
            {activeLyric || track.title}
          </button>
          <p className="text-xs font-medium truncate" style={{ color: "var(--text-secondary)" }}>
            {track.title} · {track.artist}
          </p>
        </div>

        {/* Vertical transport stack */}
        <div className="flex flex-col items-center gap-2.5 shrink-0 pb-1">
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={onToggleLike}
            aria-label="Suka"
            className="w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer"
            style={{
              borderColor: "var(--border)",
              backgroundColor: "var(--surface)",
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
            className="w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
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
            className="w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
          >
            <SkipForward size={16} />
          </motion.button>
        </div>
      </div>
    </div>
  );
};
