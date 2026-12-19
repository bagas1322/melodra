import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Pause, Play, SkipForward, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { extractCoverPalette } from "../services/colorExtractor";
import { useMelodra } from "../store/useMelodraStore";

export const AmbientPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentTrack, isPlaying, togglePlay, playNext, seek, lyrics, currentTime } = useMelodra();
  const [controlsVisible, setControlsVisible] = useState(true);
  const [bgColor, setBgColor] = useState("#121314");
  const activeLyricRef = useRef<HTMLButtonElement | null>(null);
  const [clock, setClock] = useState(() =>
    new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(new Date())
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(
        new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(new Date())
      );
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!currentTrack?.cover) return;
    extractCoverPalette(currentTrack.cover).then((pal) => setBgColor(pal.secondary));
  }, [currentTrack?.cover]);

  useEffect(() => {
    if (!controlsVisible) return;
    const t = window.setTimeout(() => setControlsVisible(false), 3200);
    return () => window.clearTimeout(t);
  }, [controlsVisible]);

  const activeLyricIndex = useMemo(() => {
    if (!lyrics?.synced || lyrics.lines.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < lyrics.lines.length; i++) {
      if (lyrics.lines[i].time <= currentTime + 0.25) idx = i;
      else break;
    }
    return idx;
  }, [lyrics, currentTime]);

  useEffect(() => {
    if (activeLyricRef.current) {
      activeLyricRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeLyricIndex]);

  if (!currentTrack) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#111110] text-[#F2EFE9] gap-4 p-6">
        <p className="text-sm opacity-75">Putar lagu terlebih dahulu untuk masuk Mode Ambient.</p>
        <button
          type="button"
          onClick={() => navigate("/home")}
          className="px-5 min-h-[42px] rounded-full bg-white text-black text-xs font-semibold cursor-pointer"
        >
          Kembali ke Beranda
        </button>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] w-full overflow-hidden flex flex-col px-6 md:px-12 lg:px-16 py-6 select-none"
      style={{
        backgroundColor: bgColor,
        transition: "background-color 1.4s ease",
        paddingTop: "calc(1.25rem + env(safe-area-inset-top, 0px))",
        paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))",
      }}
      onClick={() => setControlsVisible(true)}
      onMouseMove={() => setControlsVisible(true)}
    >
      {/* Gentle breathing layer */}
      <motion.div
        animate={{ opacity: [0.16, 0.28, 0.16], scale: [1, 1.04, 1] }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        className="absolute inset-0 pointer-events-none"
        style={{
          background: "radial-gradient(circle at center, rgba(255,255,255,0.12), transparent 68%)",
        }}
      />

      {/* Responsive 2-column split (Left Cover & Info, Right Synced Lyrics) */}
      <div className="relative z-10 flex-1 min-h-0 max-w-6xl mx-auto w-full grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-12 items-center">
        {/* Left: Cover + Title + Artist + Clock */}
        <div className="md:col-span-5 flex flex-col items-center md:items-start text-center md:text-left shrink-0">
          <p className="text-xs font-semibold tracking-widest text-white/55 tabular-nums mb-4">
            {clock}
          </p>
          <motion.img
            src={currentTrack.cover}
            alt={currentTrack.title}
            animate={{ scale: isPlaying ? 1 : 0.96 }}
            transition={{ type: "spring", stiffness: 200, damping: 26 }}
            className="w-48 h-48 sm:w-60 sm:h-60 md:w-full md:max-w-[360px] md:h-auto aspect-square rounded-2xl object-cover shadow-2xl"
          />
          <div className="mt-5 max-w-sm space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2EFE9] truncate">
              {currentTrack.title}
            </h1>
            <p className="text-sm sm:text-base text-[#D2CEC6] truncate">{currentTrack.artist}</p>
          </div>
        </div>

        {/* Right: Synced Lyrics with Apple Music fade mask */}
        <div
          className="md:col-span-7 h-full min-h-0 max-h-[42dvh] md:max-h-[78dvh] overflow-y-auto no-scrollbar py-12"
          style={{
            maskImage: "linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)",
            WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {!lyrics || lyrics.lines.length === 0 ? (
            <div className="h-full flex items-center justify-center md:justify-start">
              <p className="text-base text-white/50">Lirik belum tersedia untuk lagu ini.</p>
            </div>
          ) : (
            <div className="space-y-4 md:space-y-5">
              {lyrics.lines.map((line, idx) => {
                const isActive = lyrics.synced && idx === activeLyricIndex;
                return (
                  <button
                    key={`${idx}-${line.time}`}
                    ref={isActive ? activeLyricRef : null}
                    type="button"
                    onClick={() => lyrics.synced && seek(line.time)}
                    className={`block w-full text-center md:text-left font-display leading-snug origin-left transition-all duration-300 cursor-pointer ${
                      isActive
                        ? "text-2xl sm:text-3xl md:text-4xl font-bold text-[#F2EFE9] opacity-100 my-3"
                        : "text-lg sm:text-xl md:text-2xl font-medium text-white opacity-35 hover:opacity-65"
                    }`}
                  >
                    {line.text || "..."}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Subtle auto-hiding controls */}
      <AnimatePresence>
        {controlsVisible && (
          <motion.div
            key="ambient-controls"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.22 }}
            className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-4 py-2 rounded-full bg-black/45 border border-white/15"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Jeda" : "Putar"}
              className="w-11 h-11 rounded-full bg-white text-black flex items-center justify-center cursor-pointer"
            >
              {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
            </button>
            <button
              type="button"
              onClick={playNext}
              aria-label="Lagu berikutnya"
              className="w-10 h-10 rounded-full text-white flex items-center justify-center cursor-pointer"
            >
              <SkipForward size={18} />
            </button>
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Keluar Mode Ambient"
              className="w-10 h-10 rounded-full text-white/80 flex items-center justify-center cursor-pointer"
            >
              <X size={18} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
