import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { toPng } from "html-to-image";
import { Download, Pause, Volume2, VolumeX, X } from "lucide-react";
import { FORMAT_DURATION } from "../../data/constants";
import { WrappedStats } from "../../services/exporter";
import { PlayHistoryEntry, Track, UserProfile } from "../../types/music";
import { MusicReceiptSlide } from "./MusicReceiptSlide";

interface WrappedStoryProps {
  open: boolean;
  onClose: () => void;
  stats: WrappedStats;
  history: PlayHistoryEntry[];
  profile: UserProfile;
  isId: boolean;
  onDownloadPng: () => Promise<void>;
  onSharePng: () => Promise<void>;
  onStartSoundtrack?: (track: Track) => void;
  onToggleMute?: () => void;
  isMuted?: boolean;
}

const SLIDE_COUNT = 8; // 0 (loader) .. 7 (receipt summary)
const SLIDE_DURATION_MS = 7600;
const WIPE_EASE = [0.76, 0, 0.24, 1] as const;

interface SlideTheme {
  bg: string;
  fg: string;
  muted: string;
  accent: string;
  gridClass: string;
  marqueeBg: string;
  marqueeFg: string;
  isDark: boolean;
}

const SLIDE_THEMES: SlideTheme[] = [
  { bg: "#111110", fg: "#F4F1EA", muted: "rgba(244,241,234,0.58)", accent: "#C8F135", gridClass: "wrapped-grid-dark", marqueeBg: "#C8F135", marqueeFg: "#111110", isDark: true },
  { bg: "#F4F1EA", fg: "#111110", muted: "rgba(17,17,16,0.58)", accent: "#E63928", gridClass: "wrapped-grid-light", marqueeBg: "#111110", marqueeFg: "#F4F1EA", isDark: false },
  { bg: "#E63928", fg: "#F4F1EA", muted: "rgba(244,241,234,0.78)", accent: "#C8F135", gridClass: "wrapped-grid-dark", marqueeBg: "#111110", marqueeFg: "#C8F135", isDark: true },
  { bg: "#1D4ED8", fg: "#F4F1EA", muted: "rgba(244,241,234,0.75)", accent: "#C8F135", gridClass: "wrapped-grid-dark", marqueeBg: "#F4F1EA", marqueeFg: "#1D4ED8", isDark: true },
  { bg: "#C8F135", fg: "#111110", muted: "rgba(17,17,16,0.62)", accent: "#111110", gridClass: "wrapped-grid-light", marqueeBg: "#111110", marqueeFg: "#C8F135", isDark: false },
  { bg: "#111110", fg: "#F4F1EA", muted: "rgba(244,241,234,0.56)", accent: "#E63928", gridClass: "wrapped-grid-dark", marqueeBg: "#E63928", marqueeFg: "#F4F1EA", isDark: true },
  { bg: "#F4F1EA", fg: "#111110", muted: "rgba(17,17,16,0.58)", accent: "#E63928", gridClass: "wrapped-grid-light", marqueeBg: "#E63928", marqueeFg: "#F4F1EA", isDark: false },
  { bg: "#111110", fg: "#F4F1EA", muted: "rgba(244,241,234,0.56)", accent: "#C8F135", gridClass: "wrapped-grid-dark", marqueeBg: "#C8F135", marqueeFg: "#111110", isDark: true },
];

const SLIDE_NAMES = ["loader", "intro", "menit", "jam-puncak", "artis", "top-lagu", "usia-musik", "nota"];
const DISPLAY_FONT = "'Anton', 'Bebas Neue', sans-serif";
const MONO_FONT = "'JetBrains Mono', 'IBM Plex Mono', monospace";

/**
 * Masked Line Reveal: teks meluncur naik tegas keluar dari garis potong tak terlihat.
 */
const MaskedReveal: React.FC<{
  children: React.ReactNode;
  delay?: number;
  className?: string;
}> = ({ children, delay = 0.08, className = "" }) => (
  <div className={`overflow-hidden ${className}`}>
    <motion.div
      initial={{ y: "105%" }}
      animate={{ y: "0%" }}
      transition={{ duration: 0.58, delay, ease: WIPE_EASE }}
      style={{ willChange: "transform" }}
    >
      {children}
    </motion.div>
  </div>
);

/**
 * Mechanical Odometer Counter (tabular-nums, tajam & berhenti tegas tanpa confetti).
 */
const OdometerNumber: React.FC<{
  target: number;
  durationMs?: number;
  className?: string;
}> = ({ target, durationMs = 1500, className }) => {
  const [val, setVal] = useState(0);

  useEffect(() => {
    setVal(0);
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 4);
      setVal(Math.round(target * eased));
      if (p < 1) {
        raf = window.requestAnimationFrame(tick);
      }
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return <span className={`tabular-nums ${className || ""}`}>{val.toLocaleString()}</span>;
};

/**
 * Kinetic Marquee Banner: pita teks tipis berjalan horizontal tanpa henti.
 */
const MarqueeRibbon: React.FC<{ text: string; bg: string; fg: string }> = ({ text, bg, fg }) => {
  const chunk = `${text} /// ${text} /// ${text} /// ${text} /// `;
  return (
    <div
      className="w-full overflow-hidden py-1.5 select-none shrink-0"
      style={{ backgroundColor: bg, color: fg, fontFamily: MONO_FONT }}
      aria-hidden="true"
    >
      <div className="wrapped-marquee-track text-[10px] font-bold uppercase tracking-[0.18em]">
        <span className="pr-4">{chunk}</span>
        <span className="pr-4">{chunk}</span>
      </div>
    </div>
  );
};

export const WrappedStory: React.FC<WrappedStoryProps> = ({
  open,
  onClose,
  stats,
  history,
  profile,
  isId,
  onDownloadPng,
  onSharePng,
  onStartSoundtrack,
  onToggleMute,
  isMuted = false,
}) => {
  const [slide, setSlide] = useState(0);
  const [loaderPct, setLoaderPct] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const activeSlideRef = useRef<HTMLDivElement | null>(null);
  const pressTimerRef = useRef<number | null>(null);
  const longPressedRef = useRef(false);

  const captureActiveSlideDataUrl = async (): Promise<{ dataUrl: string; filename: string } | null> => {
    const node = activeSlideRef.current;
    if (!node) return null;
    try {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      const themeBg = (SLIDE_THEMES[slide] || SLIDE_THEMES[0]).bg;
      const dataUrl = await toPng(node, {
        pixelRatio: 2.5,
        cacheBust: true,
        backgroundColor: themeBg,
        filter: (el) => !(el instanceof HTMLElement && el.hasAttribute("data-export-ignore")),
      });
      const slideSlug = SLIDE_NAMES[slide] || `slide-${slide}`;
      return { dataUrl, filename: `melodra-wrapped-${slideSlug}-2026.png` };
    } catch {
      return null;
    }
  };

  const handleCaptureDownload = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setIsPaused(true);
    try {
      const captured = await captureActiveSlideDataUrl();
      if (!captured) {
        await onDownloadPng();
        return;
      }
      const a = document.createElement("a");
      a.href = captured.dataUrl;
      a.download = captured.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } finally {
      setIsExporting(false);
      setIsPaused(false);
    }
  };

  const handleCaptureShare = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setIsPaused(true);
    try {
      const captured = await captureActiveSlideDataUrl();
      if (!captured) {
        await onSharePng();
        return;
      }
      const res = await fetch(captured.dataUrl);
      const blob = await res.blob();
      const file = new File([blob], captured.filename, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "Melodra Wrapped 2026",
        });
        return;
      }
      const a = document.createElement("a");
      a.href = captured.dataUrl;
      a.download = captured.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      // ignore user cancel
    } finally {
      setIsExporting(false);
      setIsPaused(false);
    }
  };

  const derived = useMemo(() => {
    const trackMap = new Map<string, { track: Track; plays: number }>();
    const artistMap = new Map<string, { name: string; cover: string; plays: number }>();
    const hourCounts = new Array(24).fill(0);

    history.forEach((h) => {
      const ex = trackMap.get(h.track.id);
      if (ex) ex.plays += 1;
      else trackMap.set(h.track.id, { track: h.track, plays: 1 });

      const ae = artistMap.get(h.track.artist);
      if (ae) ae.plays += 1;
      else
        artistMap.set(h.track.artist, {
          name: h.track.artist,
          cover: h.track.artistPicture || h.track.cover,
          plays: 1,
        });

      const d = new Date(h.playedAt);
      if (!Number.isNaN(d.getTime())) {
        hourCounts[d.getHours()] += 1;
      }
    });

    const topTracks = Array.from(trackMap.values()).sort((a, b) => b.plays - a.plays).slice(0, 5);
    const topArtists = Array.from(artistMap.values()).sort((a, b) => b.plays - a.plays).slice(0, 5);
    const covers = Array.from(new Set(history.map((h) => h.track.cover).filter(Boolean))).slice(0, 4);

    let peakHour = 21;
    let maxH = -1;
    hourCounts.forEach((c, idx) => {
      if (c > maxH) {
        maxH = c;
        peakHour = idx;
      }
    });

    const uniqueArtists = Math.max(artistMap.size, 0);
    const uniqueSongs = Math.max(trackMap.size, stats.totalPlays > 0 ? 1 : 0);
    const listeningAge = 18 + ((uniqueArtists * 3 + peakHour) % 14);
    const hoursSpent = Math.max(1, Math.round(stats.totalMinutes / 60));

    return {
      topTracks,
      topArtists,
      covers,
      hourCounts,
      peakHour,
      uniqueArtists,
      uniqueSongs,
      listeningAge,
      hoursSpent,
    };
  }, [history, stats.totalMinutes, stats.totalPlays]);

  // Reset & start soundtrack on open
  useEffect(() => {
    if (!open) {
      setSlide(0);
      setLoaderPct(0);
      setIsPaused(false);
      return;
    }
    const leadTrack = derived.topTracks[0]?.track;
    if (leadTrack && onStartSoundtrack) {
      onStartSoundtrack(leadTrack);
    }
  }, [open]);

  // Slide 0 fast editorial loader (0 -> 100%)
  useEffect(() => {
    if (!open || slide !== 0) return;
    setLoaderPct(0);
    const start = performance.now();
    const dur = 1800;
    let raf = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      setLoaderPct(Math.round(p * 100));
      if (p < 1) {
        raf = window.requestAnimationFrame(tick);
      } else {
        window.setTimeout(() => setSlide(1), 160);
      }
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [open, slide]);

  // Auto-advance slides 1..6 (respects long-press pause)
  useEffect(() => {
    if (!open || slide === 0 || slide === SLIDE_COUNT - 1 || isPaused) return;
    const timer = window.setTimeout(() => {
      setSlide((s) => Math.min(SLIDE_COUNT - 1, s + 1));
    }, SLIDE_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [open, slide, isPaused]);

  const handlePointerDown = () => {
    longPressedRef.current = false;
    pressTimerRef.current = window.setTimeout(() => {
      longPressedRef.current = true;
      setIsPaused(true);
    }, 200);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pressTimerRef.current) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    if (longPressedRef.current) {
      setIsPaused(false);
      longPressedRef.current = false;
      return;
    }
    if (slide === 0) return;
    const target = e.target as HTMLElement;
    if (target.closest("button")) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x < rect.width * 0.32) {
      setSlide((s) => Math.max(1, s - 1));
    } else if (slide < SLIDE_COUNT - 1) {
      setSlide((s) => Math.min(SLIDE_COUNT - 1, s + 1));
    }
  };

  if (!open) return null;

  const theme = SLIDE_THEMES[slide] || SLIDE_THEMES[0];
  const topArtist = derived.topArtists[0];
  const topTrack = derived.topTracks[0];
  const peakHourLabel = `${String(derived.peakHour).padStart(2, "0")}:00`;
  const maxHourCount = Math.max(1, ...derived.hourCounts);

  const marqueeText =
    slide === 2
      ? isId
        ? "TOTAL ROTASI 2026"
        : "TOTAL ROTATION 2026"
      : slide === 4
        ? isId
          ? "ARTIS #1 PILIHANMU"
          : "#1 TOP ARTIST"
        : slide === 5
          ? isId
            ? "TOP 5 LAGU TERPUTAR"
            : "TOP 5 TRACKS"
          : "MELODRA WRAPPED 2026";

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#111110] select-none"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => {
        if (pressTimerRef.current) window.clearTimeout(pressTimerRef.current);
        setIsPaused(false);
      }}
    >
      {/* Story Frame (Full mobile / 9:16 desktop poster frame) */}
      <div className="relative w-full h-full sm:w-[420px] sm:h-[min(840px,94dvh)] sm:rounded-[28px] overflow-hidden border-0 sm:border sm:border-white/15 bg-[#111110]">
        {/* Persistent Top Chrome: Segmented Progress Bar + Controls (ignored in PNG export) */}
        <div
          data-export-ignore="true"
          className="absolute top-0 inset-x-0 z-40 px-3.5 pb-2 space-y-2.5 pointer-events-auto"
          style={{ paddingTop: "calc(0.75rem + env(safe-area-inset-top, 0px))" }}
        >
          {/* Segmented Progress Bar */}
          <div className="flex gap-1">
            {Array.from({ length: SLIDE_COUNT - 1 }, (_, i) => {
              const idx = i + 1;
              const isPast = slide > idx;
              const isCurr = slide === idx;
              return (
                <div
                  key={idx}
                  className="h-[3px] flex-1 overflow-hidden"
                  style={{
                    backgroundColor: theme.isDark ? "rgba(255,255,255,0.22)" : "rgba(17,17,16,0.18)",
                  }}
                >
                  <motion.div
                    key={`${idx}-${slide}-${isPaused}`}
                    initial={{ scaleX: isPast ? 1 : 0 }}
                    animate={{ scaleX: isPast ? 1 : isCurr ? (isPaused ? 0.5 : 1) : 0 }}
                    transition={
                      isCurr && !isPaused && idx < SLIDE_COUNT - 1
                        ? { duration: SLIDE_DURATION_MS / 1000, ease: "linear" }
                        : { duration: 0.2 }
                    }
                    className="h-full origin-left"
                    style={{ backgroundColor: theme.fg }}
                  />
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="text-[10px] font-bold uppercase tracking-[0.2em] px-2 py-0.5 border"
                style={{
                  color: theme.fg,
                  borderColor: theme.isDark ? "rgba(255,255,255,0.3)" : "rgba(17,17,16,0.3)",
                  fontFamily: MONO_FONT,
                }}
              >
                {String(Math.max(1, slide)).padStart(2, "0")}/{String(SLIDE_COUNT - 1).padStart(2, "0")}
              </span>
              {isPaused && (
                <span
                  className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5"
                  style={{ backgroundColor: theme.fg, color: theme.bg, fontFamily: MONO_FONT }}
                >
                  <Pause size={9} fill="currentColor" /> PAUSE
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {slide > 0 && slide < SLIDE_COUNT - 1 && (
                <button
                  type="button"
                  onClick={() => void handleCaptureDownload()}
                  disabled={isExporting}
                  aria-label={isId ? "Simpan PNG" : "Save PNG"}
                  className="w-8 h-8 flex items-center justify-center border cursor-pointer disabled:opacity-50"
                  style={{
                    color: theme.fg,
                    borderColor: theme.isDark ? "rgba(255,255,255,0.28)" : "rgba(17,17,16,0.28)",
                    backgroundColor: theme.bg,
                  }}
                >
                  <Download size={14} />
                </button>
              )}
              {onToggleMute && (
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={isMuted ? "Unmute" : "Mute"}
                  className="w-8 h-8 flex items-center justify-center border cursor-pointer"
                  style={{
                    color: theme.fg,
                    borderColor: theme.isDark ? "rgba(255,255,255,0.28)" : "rgba(17,17,16,0.28)",
                    backgroundColor: theme.bg,
                  }}
                >
                  {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label={isId ? "Tutup" : "Close"}
                className="w-8 h-8 flex items-center justify-center border cursor-pointer"
                style={{
                  color: theme.fg,
                  borderColor: theme.isDark ? "rgba(255,255,255,0.28)" : "rgba(17,17,16,0.28)",
                  backgroundColor: theme.bg,
                }}
              >
                <X size={15} />
              </button>
            </div>
          </div>
        </div>

        {/* Active Slide with Solid Block Wipe / Curtain Transition */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={slide}
            ref={activeSlideRef}
            data-wrapped-slide={slide}
            initial={{ clipPath: "inset(100% 0% 0% 0%)" }}
            animate={{ clipPath: "inset(0% 0% 0% 0%)" }}
            exit={{ clipPath: "inset(0% 0% 100% 0%)" }}
            transition={{ duration: 0.44, ease: WIPE_EASE }}
            className="absolute inset-0 flex flex-col justify-between overflow-hidden"
            style={{ backgroundColor: theme.bg, color: theme.fg, willChange: "clip-path" }}
          >
            {/* Thin 1px Swiss Grid + Subtle Paper Grain (NO gradient, NO blob) */}
            <div className={`absolute inset-0 ${theme.gridClass} pointer-events-none`} aria-hidden="true" />
            <div className="absolute inset-0 wrapped-grain" aria-hidden="true" />

            {/* Main Slide Body */}
            <div className="relative z-10 flex-1 min-h-0 flex flex-col">
              {/* SLIDE 0: Editorial Index Loader */}
              {slide === 0 && (
                <div className="flex-1 flex flex-col justify-between px-6 pt-24 pb-8">
                  <p className="text-[11px] uppercase tracking-[0.22em]" style={{ color: theme.muted, fontFamily: MONO_FONT }}>
                    {isId ? "ARSIP AUDIO / 2026" : "AUDIO ARCHIVE / 2026"}
                  </p>
                  <div className="space-y-4">
                    <MaskedReveal>
                      <h1 className="text-[4.5rem] leading-[0.86] tracking-tighter uppercase" style={{ fontFamily: DISPLAY_FONT }}>
                        MELODRA
                      </h1>
                    </MaskedReveal>
                    <MaskedReveal delay={0.1}>
                      <h2 className="text-[3.5rem] leading-[0.88] tracking-tighter uppercase" style={{ fontFamily: DISPLAY_FONT, color: theme.accent }}>
                        WRAPPED ’26
                      </h2>
                    </MaskedReveal>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold tabular-nums" style={{ fontFamily: MONO_FONT }}>
                      <span>{isId ? "MENYUSUN DATA..." : "COMPILING DATA..."}</span>
                      <span>{loaderPct}%</span>
                    </div>
                    <div className="h-2 w-full bg-white/15 overflow-hidden">
                      <div className="h-full bg-[#C8F135] origin-left" style={{ transform: `scaleX(${loaderPct / 100})` }} />
                    </div>
                  </div>
                </div>
              )}

              {/* SLIDE 1: Editorial Poster Cover */}
              {slide === 1 && (
                <div className="flex-1 flex flex-col justify-between px-6 pt-24 pb-6">
                  <div className="flex items-start justify-between border-b border-current/20 pb-3">
                    <span className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ fontFamily: MONO_FONT }}>
                      VOL. 2026
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ fontFamily: MONO_FONT }}>
                      {profile.name || "LISTENER"}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <MaskedReveal>
                      <p className="text-[5rem] leading-[0.84] tracking-tighter uppercase" style={{ fontFamily: DISPLAY_FONT }}>
                        {isId ? "TAHUN" : "YOUR"}
                      </p>
                    </MaskedReveal>
                    <MaskedReveal delay={0.08}>
                      <p className="text-[5rem] leading-[0.84] tracking-tighter uppercase" style={{ fontFamily: DISPLAY_FONT, color: theme.accent }}>
                        {isId ? "MUSIKMU" : "YEAR IN"}
                      </p>
                    </MaskedReveal>
                    <MaskedReveal delay={0.16}>
                      <p className="text-[5rem] leading-[0.84] tracking-tighter uppercase" style={{ fontFamily: DISPLAY_FONT }}>
                        2026.
                      </p>
                    </MaskedReveal>
                  </div>

                  <div className="grid grid-cols-4 gap-2 pt-4 border-t border-current/20">
                    {(derived.covers.length > 0 ? derived.covers : [topTrack?.track.cover || ""]).slice(0, 4).map((cov, idx) =>
                      cov ? (
                        <motion.img
                          key={idx}
                          src={cov}
                          alt=""
                          initial={{ opacity: 0, y: 14 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.2 + idx * 0.06, duration: 0.4, ease: WIPE_EASE }}
                          className="w-full aspect-square object-cover border border-[#111110]"
                        />
                      ) : (
                        <div key={idx} className="w-full aspect-square bg-[#111110]" />
                      )
                    )}
                  </div>
                </div>
              )}

              {/* SLIDE 2: Total Minutes & Plays Odometer (Vermilion Solid) */}
              {slide === 2 && (
                <div className="flex-1 flex flex-col justify-between px-6 pt-24 pb-6">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ fontFamily: MONO_FONT }}>
                    {isId ? "01 // DURASI DENGAR" : "01 // LISTENING TIME"}
                  </p>

                  <div className="space-y-4">
                    <MaskedReveal>
                      <div className="text-[5.5rem] sm:text-[6.2rem] leading-[0.85] tracking-tighter" style={{ fontFamily: DISPLAY_FONT }}>
                        <OdometerNumber target={Math.max(stats.totalMinutes, 1)} />
                      </div>
                    </MaskedReveal>
                    <MaskedReveal delay={0.1}>
                      <p className="text-3xl leading-none uppercase tracking-tight" style={{ fontFamily: DISPLAY_FONT, color: theme.accent }}>
                        {isId ? "MENIT TERPUTAR" : "MINUTES STREAMED"}
                      </p>
                    </MaskedReveal>
                    <p className="text-xs leading-relaxed pt-2 max-w-[260px]" style={{ color: theme.muted, fontFamily: MONO_FONT }}>
                      {isId
                        ? `Setara ±${derived.hoursSpent} jam musik penuh tanpa henti sepanjang tahun.`
                        : `Equal to roughly ${derived.hoursSpent} hours of non-stop rotation this year.`}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 border-t border-white/25 pt-4 gap-4" style={{ fontFamily: MONO_FONT }}>
                    <div>
                      <p className="text-[10px] uppercase opacity-75">{isId ? "TOTAL PUTAR" : "PLAYS"}</p>
                      <p className="text-2xl font-bold tabular-nums">{stats.totalPlays.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase opacity-75">{isId ? "LAGU UNIK" : "UNIQUE TRACKS"}</p>
                      <p className="text-2xl font-bold tabular-nums">{derived.uniqueSongs}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* SLIDE 3: Peak Hour Rhythm Grid (Cobalt Solid) */}
              {slide === 3 && (
                <div className="flex-1 flex flex-col justify-between px-6 pt-24 pb-6">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ fontFamily: MONO_FONT }}>
                    {isId ? "02 // JAM PUNCAK" : "02 // PEAK HOUR"}
                  </p>

                  <div className="space-y-3">
                    <MaskedReveal>
                      <p className="text-[5.2rem] leading-[0.86] tracking-tighter tabular-nums" style={{ fontFamily: DISPLAY_FONT }}>
                        {peakHourLabel}
                      </p>
                    </MaskedReveal>
                    <MaskedReveal delay={0.1}>
                      <p className="text-xl uppercase tracking-tight" style={{ fontFamily: DISPLAY_FONT, color: theme.accent }}>
                        {isId ? "WAKTU PALING AKTIF" : "MOST ACTIVE WINDOW"}
                      </p>
                    </MaskedReveal>
                  </div>

                  {/* Crisp flat 24-hour bar chart */}
                  <div className="space-y-2">
                    <div className="h-32 flex items-end gap-[3px] border-b border-white/30 pb-1">
                      {derived.hourCounts.map((count, hr) => {
                        const pct = Math.max(8, Math.round((count / maxHourCount) * 100));
                        const isPeak = hr === derived.peakHour;
                        return (
                          <motion.div
                            key={hr}
                            initial={{ scaleY: 0 }}
                            animate={{ scaleY: 1 }}
                            transition={{ duration: 0.45, delay: 0.08 + hr * 0.015, ease: WIPE_EASE }}
                            className="flex-1 origin-bottom"
                            style={{
                              height: `${pct}%`,
                              backgroundColor: isPeak ? "#C8F135" : "rgba(244,241,234,0.35)",
                            }}
                          />
                        );
                      })}
                    </div>
                    <div className="flex justify-between text-[10px] opacity-80" style={{ fontFamily: MONO_FONT }}>
                      <span>00:00</span>
                      <span>12:00</span>
                      <span>23:00</span>
                    </div>
                  </div>
                </div>
              )}

              {/* SLIDE 4: #1 Top Artist Poster (Acid Lime Solid) */}
              {slide === 4 && (
                <div className="flex-1 flex flex-col justify-between px-6 pt-24 pb-6">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.2em]" style={{ fontFamily: MONO_FONT }}>
                    <span>{isId ? "03 // ARTIS UTAMA" : "03 // TOP ARTIST"}</span>
                    <span className="px-2 py-0.5 bg-[#111110] text-[#C8F135]">#01</span>
                  </div>

                  {topArtist?.cover && (
                    <motion.div
                      initial={{ clipPath: "inset(0 100% 0 0)" }}
                      animate={{ clipPath: "inset(0 0% 0 0)" }}
                      transition={{ duration: 0.55, ease: WIPE_EASE }}
                      className="w-56 h-56 mx-auto border-2 border-[#111110] overflow-hidden shrink-0"
                    >
                      <img src={topArtist.cover} alt={topArtist.name} className="w-full h-full object-cover" />
                    </motion.div>
                  )}

                  <div className="space-y-2 border-t-2 border-[#111110] pt-3">
                    <MaskedReveal>
                      <h2 className="text-[3.4rem] leading-[0.88] tracking-tighter uppercase truncate" style={{ fontFamily: DISPLAY_FONT }}>
                        {topArtist?.name || "-"}
                      </h2>
                    </MaskedReveal>
                    <p className="text-xs font-bold uppercase tracking-wider" style={{ fontFamily: MONO_FONT }}>
                      {topArtist?.plays || 0} {isId ? "KALI DIPUTAR TAHUN INI" : "PLAYS THIS YEAR"}
                    </p>
                  </div>
                </div>
              )}

              {/* SLIDE 5: Top 5 Tracks Editorial List (Ink Black Solid) */}
              {slide === 5 && (
                <div className="flex-1 flex flex-col justify-between px-6 pt-24 pb-6">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ fontFamily: MONO_FONT, color: theme.accent }}>
                    {isId ? "04 // 5 LAGU TERATAS" : "04 // TOP 5 TRACKS"}
                  </p>

                  <div className="divide-y divide-white/15 border-y border-white/20">
                    {derived.topTracks.map((item, idx) => (
                      <motion.div
                        key={item.track.id || idx}
                        initial={{ opacity: 0, x: -16 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.08 + idx * 0.06, duration: 0.36, ease: WIPE_EASE }}
                        className="py-3 flex items-center gap-3"
                      >
                        <span
                          className="text-2xl leading-none w-8 shrink-0 tabular-nums"
                          style={{ fontFamily: DISPLAY_FONT, color: idx === 0 ? theme.accent : theme.fg }}
                        >
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        {item.track.cover && (
                          <img src={item.track.cover} alt="" className="w-10 h-10 object-cover border border-white/20 shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold truncate uppercase">{item.track.title}</p>
                          <p className="text-[10px] truncate uppercase" style={{ color: theme.muted, fontFamily: MONO_FONT }}>
                            {item.track.artist}
                          </p>
                        </div>
                        <span className="text-[10px] tabular-nums shrink-0" style={{ color: theme.muted, fontFamily: MONO_FONT }}>
                          {FORMAT_DURATION(item.track.duration || 210)}
                        </span>
                      </motion.div>
                    ))}
                  </div>

                  <p className="text-[10px] uppercase tracking-[0.2em]" style={{ color: theme.muted, fontFamily: MONO_FONT }}>
                    {isId ? "DIPUTAR PALING SERING DI MELODRA" : "MOST REPLAYED ON MELODRA"}
                  </p>
                </div>
              )}

              {/* SLIDE 6: Archive Listening Age (Off-White Paper Solid) */}
              {slide === 6 && (
                <div className="flex-1 flex flex-col justify-between px-6 pt-24 pb-6">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ fontFamily: MONO_FONT }}>
                    {isId ? "05 // PROFIL TELINGA" : "05 // LISTENING AGE"}
                  </p>

                  <div className="space-y-3">
                    <p className="text-xs uppercase font-bold tracking-[0.18em]" style={{ color: theme.muted, fontFamily: MONO_FONT }}>
                      {isId ? "USIA MUSIKMU" : "YOUR SONIC AGE"}
                    </p>
                    <MaskedReveal>
                      <div className="text-[7.2rem] leading-[0.82] tracking-tighter" style={{ fontFamily: DISPLAY_FONT, color: theme.accent }}>
                        <OdometerNumber target={derived.listeningAge} durationMs={1100} />
                      </div>
                    </MaskedReveal>
                    <MaskedReveal delay={0.12}>
                      <p className="text-2xl uppercase tracking-tight" style={{ fontFamily: DISPLAY_FONT }}>
                        {isId ? "TAHUN · KURATOR EKLEKTIK" : "YEARS · ECLECTIC CURATOR"}
                      </p>
                    </MaskedReveal>
                  </div>

                  <div className="border-t-2 border-[#111110] pt-3 flex items-center justify-between text-[10px] font-bold uppercase" style={{ fontFamily: MONO_FONT }}>
                    <span>{derived.uniqueArtists} {isId ? "ARTIS UNIK" : "ARTISTS"}</span>
                    <span>→ {isId ? "LANJUT KE NOTA" : "NEXT: RECEIPT"}</span>
                  </div>
                </div>
              )}

              {/* SLIDE 7: Thermal Music Receipt Slide */}
              {slide === 7 && (
                <MusicReceiptSlide
                  listenerName={profile.name || "Melodra Listener"}
                  totalMinutes={stats.totalMinutes}
                  totalPlays={stats.totalPlays}
                  topArtistName={topArtist?.name || "-"}
                  topTracks={derived.topTracks}
                  isId={isId}
                  onDownloadPng={handleCaptureDownload}
                  onSharePng={handleCaptureShare}
                />
              )}
            </div>

            {/* Bottom Kinetic Marquee Banner */}
            {slide < SLIDE_COUNT - 1 && (
              <MarqueeRibbon text={marqueeText} bg={theme.marqueeBg} fg={theme.marqueeFg} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};
