import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, Pause, Share2, Volume2, VolumeX, X } from "lucide-react";
import { WrappedStats } from "../../services/exporter";
import { PlayHistoryEntry, Track, UserProfile } from "../../types/music";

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

const SLIDE_COUNT = 8; // 0 (loader) .. 7 (summary)
const SLIDE_DURATION_MS = 7800;

/**
 * Rapid odometer counter powered by requestAnimationFrame (60fps, GPU-safe).
 */
const OdometerNumber: React.FC<{
  target: number;
  durationMs?: number;
  onDone?: () => void;
  className?: string;
}> = ({ target, durationMs = 2400, onDone, className }) => {
  const [val, setVal] = useState(0);
  const doneRef = useRef(false);

  useEffect(() => {
    doneRef.current = false;
    setVal(0);
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      // Cubic ease-out for satisfying deceleration
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(target * eased));
      if (p < 1) {
        raf = window.requestAnimationFrame(tick);
      } else if (!doneRef.current) {
        doneRef.current = true;
        onDone?.();
      }
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [target, durationMs, onDone]);

  return <span className={className}>{val.toLocaleString()}</span>;
};

/**
 * Lightweight CSS/Framer particle burst (capped at 42 particles).
 */
const ParticleBurst: React.FC<{ active: boolean; colors?: string[] }> = ({
  active,
  colors = ["#FACC15", "#F472B6", "#34D399", "#60A5FA", "#FBBF24"],
}) => {
  const particles = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => {
        const angle = (i / 36) * Math.PI * 2 + (i % 3) * 0.11;
        const dist = 90 + (i % 5) * 32;
        return {
          id: i,
          tx: Math.cos(angle) * dist,
          ty: Math.sin(angle) * dist,
          size: 5 + (i % 4) * 2,
          color: colors[i % colors.length],
          delay: (i % 6) * 0.03,
        };
      }),
    [colors]
  );

  if (!active) return null;
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
      {particles.map((p) => (
        <motion.span
          key={p.id}
          initial={{ opacity: 1, x: 0, y: 0, scale: 0.4 }}
          animate={{ opacity: 0, x: p.tx, y: p.ty, scale: 1.15 }}
          transition={{ duration: 1.25, delay: p.delay, ease: "easeOut" }}
          className="absolute rounded-full"
          style={{
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
          }}
        />
      ))}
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
  const [savedSlides, setSavedSlides] = useState<number[]>([]);
  const [gatePaused, setGatePaused] = useState(false);
  const [burstActive, setBurstActive] = useState(false);
  const pressTimerRef = useRef<number | null>(null);
  const longPressedRef = useRef(false);

  // Derived richer analytics from real history
  const derived = useMemo(() => {
    const trackMap = new Map<string, { track: Track; plays: number }>();
    const artistMap = new Map<string, { name: string; cover: string; plays: number }>();
    const albumSet = new Set<string>();
    const monthCounts = new Array(12).fill(0);
    const hourCounts = new Array(24).fill(0);
    const dayCounts = new Map<string, number>();

    history.forEach((h) => {
      const ex = trackMap.get(h.track.id);
      if (ex) ex.plays += 1;
      else trackMap.set(h.track.id, { track: h.track, plays: 1 });

      const ae = artistMap.get(h.track.artist);
      if (ae) ae.plays += 1;
      else artistMap.set(h.track.artist, { name: h.track.artist, cover: h.track.artistPicture || h.track.cover, plays: 1 });

      if (h.track.album) albumSet.add(h.track.album.toLowerCase());

      const d = new Date(h.playedAt);
      if (!Number.isNaN(d.getTime())) {
        monthCounts[d.getMonth()] += Math.max(1, Math.round((h.secondsListened || 180) / 60));
        hourCounts[d.getHours()] += 1;
        const dayKey = `${d.getDate()} ${new Intl.DateTimeFormat(isId ? "id-ID" : "en-US", { month: "long" }).format(d)}`;
        dayCounts.set(dayKey, (dayCounts.get(dayKey) || 0) + Math.max(1, Math.round((h.secondsListened || 180) / 60)));
      }
    });

    const topTracks = Array.from(trackMap.values()).sort((a, b) => b.plays - a.plays).slice(0, 5);
    const topArtists = Array.from(artistMap.values()).sort((a, b) => b.plays - a.plays).slice(0, 5);
    const covers = Array.from(new Set(history.map((h) => h.track.cover).filter(Boolean))).slice(0, 12);

    let peakHour = 14;
    let maxH = -1;
    hourCounts.forEach((c, idx) => {
      if (c > maxH) {
        maxH = c;
        peakHour = idx;
      }
    });

    let biggestDay = { label: isId ? "6 Desember" : "6 December", minutes: Math.max(stats.totalMinutes, 12) };
    dayCounts.forEach((mins, label) => {
      if (mins > biggestDay.minutes || biggestDay.minutes === 12) {
        biggestDay = { label, minutes: mins };
      }
    });

    const peakHourLabel =
      peakHour === 0 ? "12 AM" : peakHour < 12 ? `${peakHour} AM` : peakHour === 12 ? "12 PM" : `${peakHour - 12} PM`;

    const uniqueSongs = Math.max(trackMap.size, stats.totalPlays > 0 ? 1 : 0);
    const uniqueArtists = Math.max(artistMap.size, 0);
    const uniqueAlbums = Math.max(albumSet.size, uniqueSongs > 0 ? 1 : 0);
    const hoursSpent = Math.max(1, Math.round(stats.totalMinutes / 60));
    const listeningAge = 18 + ((uniqueArtists * 3 + peakHour) % 14);

    return {
      topTracks,
      topArtists,
      covers,
      monthCounts,
      peakHour,
      peakHourLabel,
      biggestDay,
      uniqueSongs,
      uniqueArtists,
      uniqueAlbums,
      hoursSpent,
      listeningAge,
    };
  }, [history, isId, stats.totalMinutes, stats.totalPlays]);

  // Reset on open & kick off soundtrack
  useEffect(() => {
    if (!open) {
      setSlide(0);
      setLoaderPct(0);
      setIsPaused(false);
      setGatePaused(false);
      setBurstActive(false);
      return;
    }
    const leadTrack = derived.topTracks[0]?.track;
    if (leadTrack && onStartSoundtrack) {
      onStartSoundtrack(leadTrack);
    }
  }, [open]);

  // Slide 0: smooth 0% -> 100% loader animation
  useEffect(() => {
    if (!open || slide !== 0) return;
    setLoaderPct(0);
    const start = performance.now();
    const dur = 2400;
    let raf = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      setLoaderPct(Math.round(p * 100));
      if (p < 1) {
        raf = window.requestAnimationFrame(tick);
      } else {
        window.setTimeout(() => setSlide(1), 220);
      }
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [open, slide]);

  // Auto-advance Slides 1..6 (respects long-press pause & Download Gate)
  useEffect(() => {
    if (!open || slide === 0 || slide === SLIDE_COUNT - 1 || isPaused) return;
    setGatePaused(false);
    setBurstActive(false);

    const timer = window.setTimeout(() => {
      if (!savedSlides.includes(slide)) {
        setGatePaused(true);
        return;
      }
      setSlide((s) => Math.min(SLIDE_COUNT - 1, s + 1));
    }, SLIDE_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, [open, slide, isPaused, savedSlides]);

  const handleSaveSlide = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    await onDownloadPng();
    setSavedSlides((prev) => (prev.includes(slide) ? prev : [...prev, slide]));
    setGatePaused(false);
  };

  const goNext = () => {
    setGatePaused(false);
    setSlide((s) => (s >= SLIDE_COUNT - 1 ? SLIDE_COUNT - 1 : s + 1));
  };
  const goPrev = () => {
    setGatePaused(false);
    setSlide((s) => Math.max(1, s - 1));
  };

  const handlePointerDown = () => {
    longPressedRef.current = false;
    pressTimerRef.current = window.setTimeout(() => {
      longPressedRef.current = true;
      setIsPaused(true);
    }, 240);
  };

  const handlePointerUp = () => {
    if (pressTimerRef.current) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    setIsPaused(false);
  };

  if (!open) return null;

  const yearNum = new Date().getFullYear();
  const topArtist = derived.topArtists[0] || { name: stats.topArtist?.name || "Melodra Artist", cover: "", plays: 0 };
  const topTrack = derived.topTracks[0]?.track || null;
  const maxMonth = Math.max(1, ...derived.monthCounts);

  const initials = (profile.name || "M")
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0]?.toUpperCase() || "")
    .join("");

  const slideBgGradients = [
    "radial-gradient(circle at 20% 25%, #581C87 0%, #09090B 52%), radial-gradient(circle at 80% 75%, #9A3412 0%, transparent 55%)",
    "linear-gradient(155deg, #12101A 0%, #1F1233 48%, #09090B 100%)",
    "linear-gradient(160deg, #0D1B2A 0%, #1B263B 50%, #09090B 100%)",
    "linear-gradient(160deg, #1A140B 0%, #2C1E0E 55%, #09090B 100%)",
    "linear-gradient(155deg, #1A0F24 0%, #3B1245 48%, #09090B 100%)",
    "linear-gradient(160deg, #071A17 0%, #0E332B 52%, #09090B 100%)",
    "linear-gradient(160deg, #10172A 0%, #1E293B 50%, #09090B 100%)",
    "linear-gradient(150deg, #1C1026 0%, #0C2420 50%, #09090B 100%)",
  ];

  return (
    <div
      className="fixed inset-0 z-[100] bg-neutral-950 text-white overflow-hidden select-none flex flex-col"
      style={{ background: slideBgGradients[slide] || "#09090B" }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Ambient fluid moving glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <motion.div
          animate={{ x: [0, 35, -20, 0], y: [0, -30, 25, 0], scale: [1, 1.15, 0.95, 1] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-24 -left-24 w-96 h-96 rounded-full blur-[120px] opacity-30 bg-fuchsia-500"
        />
        <motion.div
          animate={{ x: [0, -30, 25, 0], y: [0, 25, -20, 0], scale: [1, 0.92, 1.12, 1] }}
          transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full blur-[120px] opacity-30 bg-emerald-400"
        />
      </div>

      {/* Top Segmented Progress Bar + Header */}
      <header
        className="relative z-30 px-4 pt-3 pb-2 space-y-2.5 shrink-0"
        style={{ paddingTop: "calc(0.75rem + env(safe-area-inset-top, 0px))" }}
      >
        <div className="flex items-center gap-1.5">
          {Array.from({ length: SLIDE_COUNT }).map((_, i) => {
            const done = i < slide;
            const active = i === slide;
            return (
              <div key={i} className="h-1 flex-1 rounded-full bg-white/20 overflow-hidden">
                {done ? (
                  <div className="w-full h-full bg-white" />
                ) : active && slide !== 0 && slide !== SLIDE_COUNT - 1 ? (
                  <motion.div
                    key={`bar-${slide}-${isPaused}-${gatePaused}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: isPaused || gatePaused ? undefined : 1 }}
                    transition={{ duration: SLIDE_DURATION_MS / 1000, ease: "linear" }}
                    className="w-full h-full bg-white origin-left"
                  />
                ) : active && slide === 0 ? (
                  <div className="h-full bg-white" style={{ width: `${loaderPct}%` }} />
                ) : active && slide === SLIDE_COUNT - 1 ? (
                  <div className="w-full h-full bg-white" />
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold tracking-wide uppercase text-white/90">
              Melodra Wrapped {yearNum}
            </span>
            {isPaused && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-semibold">
                <Pause size={10} /> Pause
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {onToggleMute && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleMute();
                }}
                aria-label={isMuted ? "Unmute" : "Mute"}
                className="w-9 h-9 rounded-full bg-white/10 border border-white/15 flex items-center justify-center cursor-pointer"
              >
                {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              aria-label="Tutup Wrapped"
              className="w-9 h-9 rounded-full bg-white/10 border border-white/15 flex items-center justify-center cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>
      </header>

      {/* Left / Right Invisible Tap Zones for Story Navigation */}
      {slide > 0 && slide < SLIDE_COUNT - 1 && (
        <>
          <button
            type="button"
            aria-label="Slide sebelumnya"
            onClick={() => {
              if (!longPressedRef.current) goPrev();
            }}
            className="fixed inset-y-20 left-0 w-[30%] z-20 cursor-pointer bg-transparent"
          />
          <button
            type="button"
            aria-label="Slide berikutnya"
            onClick={() => {
              if (!longPressedRef.current) goNext();
            }}
            className="fixed inset-y-20 right-0 w-[30%] z-20 cursor-pointer bg-transparent"
          />
        </>
      )}

      {/* Slide Content Stage */}
      <main className="relative z-10 flex-1 min-h-0 flex items-center justify-center px-6 py-4">
        <AnimatePresence mode="wait">
          {/* SLIDE 0: Loader */}
          {slide === 0 && (
            <motion.div
              key="slide-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 1.06 }}
              transition={{ duration: 0.35 }}
              className="flex flex-col items-center justify-center text-center gap-6"
            >
              <div className="relative w-36 h-36 flex items-center justify-center">
                <motion.span
                  animate={{ rotate: 360 }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-0 rounded-full border-[3px] border-transparent border-t-amber-300 border-r-fuchsia-400"
                />
                <motion.span
                  animate={{ rotate: -360 }}
                  transition={{ duration: 3.1, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-4 rounded-full border-[2px] border-transparent border-b-emerald-300 border-l-sky-300"
                />
                <span className="font-display text-3xl font-extrabold">{loaderPct}%</span>
              </div>
              <motion.p
                animate={{ opacity: [0.55, 1, 0.55] }}
                transition={{ duration: 1.6, repeat: Infinity }}
                className="text-lg font-semibold tracking-tight text-white/90"
              >
                {isId ? "Menyusun tahun musikmu..." : "Building your year..."}
              </motion.p>
            </motion.div>
          )}

          {/* SLIDE 1: Intro + Rotating Sunburst + Scalloped Cover */}
          {slide === 1 && (
            <motion.div
              key="slide-1"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -18 }}
              className="relative w-full max-w-md h-full flex flex-col items-center justify-center text-center"
            >
              {/* Rotating sunburst geometric rays */}
              <div className="pointer-events-none absolute -inset-28 wrapped-sunburst opacity-65 rounded-full" aria-hidden="true" />

              {/* Scalloped flower-cut lead cover */}
              {derived.covers[0] && (
                <motion.div
                  initial={{ scale: 0.5, rotate: -18, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 220, damping: 18 }}
                  className="relative z-10 w-36 h-36 mb-4 scalloped-frame overflow-hidden shadow-2xl"
                >
                  <img src={derived.covers[0]} alt="" className="w-full h-full object-cover" />
                </motion.div>
              )}

              <motion.span
                initial={{ opacity: 0, rotate: -6, y: 10 }}
                animate={{ opacity: 1, rotate: -3, y: 0 }}
                className="relative z-10 inline-block px-4 py-1 rounded-full bg-amber-300 text-neutral-950 text-xs font-extrabold tracking-wide shadow-lg"
              >
                {isId ? "Kamu memutar musik." : "You pressed play."}
              </motion.span>
              <motion.h2
                initial={{ scale: 0.35, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 18 }}
                className="relative z-10 font-display text-8xl sm:text-9xl font-black tracking-tighter drop-shadow-2xl my-1"
              >
                {yearNum}
              </motion.h2>
              <div className="relative z-10 flex flex-wrap items-center justify-center gap-2 mt-2">
                <span className="px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-bold">
                  {stats.totalPlays} plays
                </span>
                <span className="px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-bold">
                  {derived.uniqueArtists} artists
                </span>
                <span className="px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-bold">
                  {derived.uniqueAlbums} albums
                </span>
              </div>
            </motion.div>
          )}

          {/* SLIDE 2: Total Minutes Odometer + Particle Burst */}
          {slide === 2 && (
            <motion.div
              key="slide-2"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="relative flex flex-col items-center justify-center text-center gap-5 max-w-sm"
            >
              <ParticleBurst active={burstActive} />
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sky-300">
                {isId ? "Tahun ini kamu mendengarkan selama" : "This year you listened for"}
              </p>

              <div className="relative w-60 h-60 flex flex-col items-center justify-center">
                <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 200 200">
                  <circle cx="100" cy="100" r="88" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="8" />
                  <motion.circle
                    cx="100"
                    cy="100"
                    r="88"
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={553}
                    initial={{ strokeDashoffset: 553 }}
                    animate={{ strokeDashoffset: 40 }}
                    transition={{ duration: 2.4, ease: "easeOut" }}
                  />
                </svg>
                <OdometerNumber
                  target={Math.max(stats.totalMinutes, stats.totalPlays * 3)}
                  durationMs={2400}
                  onDone={() => setBurstActive(true)}
                  className="font-display text-5xl sm:text-6xl font-black tracking-tight"
                />
                <span className="text-xs font-bold uppercase tracking-widest text-white/65 mt-1">
                  {isId ? "menit" : "minutes"}
                </span>
              </div>

              <p className="text-base font-medium text-white/85">
                {isId
                  ? `Setara ${derived.hoursSpent} jam penuh musik.`
                  : `That's ${derived.hoursSpent} hours well spent.`}
              </p>
            </motion.div>
          )}

          {/* SLIDE 3: Calendar Heatmap + Peak Hour Clock */}
          {slide === 3 && (
            <motion.div
              key="slide-3"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="w-full max-w-sm space-y-6 text-center"
            >
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-300">
                  {isId ? "Hari Tersibuk" : "Biggest Day"}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
                  {derived.biggestDay.label}
                </h2>
                <p className="text-xs text-white/75">
                  {derived.biggestDay.minutes} {isId ? "menit musik diputar" : "minutes of music"}
                </p>
              </div>

              {/* 12-Month Dot Matrix Heatmap */}
              <div className="grid grid-cols-6 gap-2.5 p-4 rounded-3xl bg-white/5 border border-white/10">
                {derived.monthCounts.map((val, idx) => {
                  const ratio = val / maxMonth;
                  const label = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"][idx];
                  return (
                    <motion.div
                      key={idx}
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: idx * 0.05 }}
                      className="flex flex-col items-center gap-1"
                    >
                      <span
                        className="w-7 h-7 rounded-full border border-white/10"
                        style={{
                          backgroundColor:
                            ratio > 0.7
                              ? "#FACC15"
                              : ratio > 0.35
                                ? "rgba(250,204,21,0.55)"
                                : "rgba(255,255,255,0.12)",
                          boxShadow: ratio > 0.7 ? "0 0 18px rgba(250,204,21,0.65)" : undefined,
                        }}
                      />
                      <span className="text-[10px] font-mono text-white/60">{label}</span>
                    </motion.div>
                  );
                })}
              </div>

              {/* Peak Hour Radial Clock */}
              <div className="flex items-center justify-center gap-4">
                <div className="relative w-16 h-16 rounded-full border-2 border-amber-300/60 flex items-center justify-center">
                  <motion.span
                    initial={{ rotate: 0 }}
                    animate={{ rotate: (derived.peakHour % 12) * 30 }}
                    transition={{ type: "spring", stiffness: 120, damping: 14, delay: 0.3 }}
                    className="w-0.5 h-6 bg-amber-300 origin-bottom -translate-y-3 rounded-full"
                  />
                </div>
                <div className="text-left">
                  <p className="text-xs text-white/65">{isId ? "Waktu paling hidup" : "You came alive around"}</p>
                  <p className="font-display text-2xl font-black text-amber-300">{derived.peakHourLabel}</p>
                </div>
              </div>
            </motion.div>
          )}

          {/* SLIDE 4: Top Artist Reveal & Circular Ripple */}
          {slide === 4 && (
            <motion.div
              key="slide-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full max-w-sm flex flex-col items-center text-center space-y-5"
            >
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-fuchsia-300">
                {isId ? "Artis Teratas Tahun Ini" : "Your Top Artist"}
              </p>

              <div className="relative w-36 h-36 flex items-center justify-center">
                {[0, 1].map((ring) => (
                  <motion.span
                    key={ring}
                    initial={{ scale: 0.85, opacity: 0.65 }}
                    animate={{ scale: 1.55, opacity: 0 }}
                    transition={{ duration: 2.2, repeat: Infinity, delay: ring * 0.9, ease: "easeOut" }}
                    className="absolute inset-0 rounded-full border-2 border-fuchsia-300/60"
                  />
                ))}
                <motion.div
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 260, damping: 18 }}
                  className="relative z-10 w-32 h-32 rounded-full overflow-hidden border-2 border-white/80 shadow-2xl bg-white/10 flex items-center justify-center"
                >
                  {topArtist.cover ? (
                    <img src={topArtist.cover} alt={topArtist.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-4xl font-black">{topArtist.name.slice(0, 1)}</span>
                  )}
                </motion.div>
              </div>

              <h2 className="font-display text-3xl font-black">{topArtist.name}</h2>

              {/* Staggered Top 5 Artists */}
              <div className="w-full space-y-2 pt-1">
                {derived.topArtists.slice(0, 5).map((ar, idx) => (
                  <motion.div
                    key={ar.name}
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.25 + idx * 0.08 }}
                    className="flex items-center gap-3 px-3 py-2 rounded-2xl bg-white/8 border border-white/10 text-left"
                  >
                    <span className="text-xs font-mono font-bold text-fuchsia-300 w-5">{idx + 1}</span>
                    <div className="w-8 h-8 rounded-full overflow-hidden bg-white/10 shrink-0">
                      {ar.cover && <img src={ar.cover} alt="" className="w-full h-full object-cover" />}
                    </div>
                    <span className="text-sm font-semibold truncate flex-1">{ar.name}</span>
                    <span className="text-[11px] font-mono text-white/60">{ar.plays}x</span>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {/* SLIDE 5: Top Song & Vinyl Disk Spin */}
          {slide === 5 && (
            <motion.div
              key="slide-5"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full max-w-sm flex flex-col items-center text-center space-y-5"
            >
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-300">
                {isId ? "Lagu Tahun Ini" : "Song of the Year"}
              </p>

              <div className="relative w-40 h-40 flex items-center justify-center">
                <span className="absolute -top-2 -right-2 z-20 w-11 h-11 scalloped-frame bg-amber-300 text-neutral-950 font-black text-xs flex items-center justify-center shadow-lg">
                  #1
                </span>
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
                  className="w-40 h-40 rounded-full border-4 border-neutral-800 shadow-2xl flex items-center justify-center"
                  style={{
                    background:
                      "repeating-radial-gradient(circle, #18181B 0px, #18181B 5px, #27272A 6px, #18181B 8px)",
                  }}
                >
                  <div className="w-20 h-20 scalloped-frame overflow-hidden shadow-inner bg-white/10">
                    {topTrack?.cover && (
                      <img src={topTrack.cover} alt={topTrack.title} className="w-full h-full object-cover" />
                    )}
                  </div>
                </motion.div>
              </div>

              <div>
                <h2 className="font-display text-2xl font-black line-clamp-1">
                  {topTrack?.title || stats.topTrack?.title || "Melodra"}
                </h2>
                <p className="text-sm text-white/70">
                  {topTrack?.artist || stats.topTrack?.artist || ""}
                </p>
              </div>

              <div className="w-full space-y-1.5">
                {derived.topTracks.slice(0, 5).map((item, idx) => (
                  <motion.div
                    key={item.track.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.25 + idx * 0.08 }}
                    className="flex items-center gap-3 px-3 py-1.5 rounded-xl bg-white/8 text-left"
                  >
                    <span className="text-xs font-mono font-bold text-emerald-300 w-4">{idx + 1}</span>
                    <img src={item.track.cover} alt="" className="w-8 h-8 rounded-lg object-cover shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold truncate">{item.track.title}</p>
                      <p className="text-[10px] text-white/60 truncate">{item.track.artist}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {/* SLIDE 6: Genre & Listening Age */}
          {slide === 6 && (
            <motion.div
              key="slide-6"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="w-full max-w-sm flex flex-col items-center text-center space-y-6"
            >
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-indigo-300">
                {isId ? "Tahun ini kamu menjelajahi" : "This year you explored"}
              </p>

              <div className="grid grid-cols-3 gap-3 w-full">
                {[
                  { label: isId ? "Lagu" : "Songs", val: derived.uniqueSongs },
                  { label: isId ? "Artis" : "Artists", val: derived.uniqueArtists },
                  { label: "Album", val: derived.uniqueAlbums },
                ].map((s, idx) => (
                  <motion.div
                    key={s.label}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    className="p-3.5 rounded-2xl bg-white/8 border border-white/10"
                  >
                    <p className="font-display text-2xl font-black">{s.val}</p>
                    <p className="text-[10px] uppercase tracking-wider text-white/65">{s.label}</p>
                  </motion.div>
                ))}
              </div>

              <div className="relative w-44 h-44 flex flex-col items-center justify-center">
                {[0, 1, 2].map((r) => (
                  <motion.span
                    key={r}
                    animate={{ scale: [0.9, 1.35], opacity: [0.55, 0] }}
                    transition={{ duration: 2.8, repeat: Infinity, delay: r * 0.85 }}
                    className="absolute inset-0 rounded-full border border-indigo-300/60"
                  />
                ))}
                <p className="text-[10px] uppercase tracking-widest text-indigo-200">
                  {isId ? "Usia Musikmu" : "Listening Age"}
                </p>
                <p className="font-display text-6xl font-black">{derived.listeningAge}</p>
                <p className="text-[11px] font-semibold text-white/75 mt-0.5">{stats.topGenre}</p>
              </div>
            </motion.div>
          )}

          {/* SLIDE 7: Final Full Wrapped Summary Card + 3 Scalloped Covers */}
          {slide === 7 && (
            <motion.div
              key="slide-7"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="relative w-full max-w-sm space-y-4"
            >
              {/* Moving diagonal stripes behind final summary card */}
              <div className="pointer-events-none fixed inset-0 wrapped-diag-stripes opacity-40" aria-hidden="true" />
              <div className="relative z-10 flex items-center justify-center -space-x-3 pb-1">
                {(derived.covers.length > 0 ? derived.covers.slice(0, 3) : ["", "", ""]).map((src, i) => (
                  <div
                    key={i}
                    className={`scalloped-frame overflow-hidden shadow-xl bg-white/15 ${
                      i === 1 ? "w-20 h-20 z-10" : "w-16 h-16"
                    }`}
                  >
                    {src && <img src={src} alt="" className="w-full h-full object-cover" />}
                  </div>
                ))}
              </div>
              <div className="relative z-10 p-5 rounded-3xl bg-white/10 border border-white/20 backdrop-blur-xl space-y-4 shadow-2xl">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full overflow-hidden border border-white/30 bg-white/15 flex items-center justify-center font-bold text-lg shrink-0">
                    {profile.avatarDataUrl ? (
                      <img src={profile.avatarDataUrl} alt={profile.name} className="w-full h-full object-cover" />
                    ) : (
                      initials
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-widest text-amber-300 font-bold">
                      Melodra Wrapped {yearNum}
                    </p>
                    <p className="font-display text-lg font-extrabold truncate">{profile.name}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-left">
                  <div className="p-3 rounded-2xl bg-black/25">
                    <p className="text-[10px] uppercase text-white/60">{isId ? "Artis Teratas" : "Top Artist"}</p>
                    <p className="text-sm font-bold truncate">{topArtist.name}</p>
                  </div>
                  <div className="p-3 rounded-2xl bg-black/25">
                    <p className="text-[10px] uppercase text-white/60">{isId ? "Total Menit" : "Minutes"}</p>
                    <p className="text-sm font-bold">{Math.max(stats.totalMinutes, stats.totalPlays * 3).toLocaleString()}</p>
                  </div>
                  <div className="p-3 rounded-2xl bg-black/25">
                    <p className="text-[10px] uppercase text-white/60">{isId ? "Lagu Teratas" : "Top Song"}</p>
                    <p className="text-sm font-bold truncate">{topTrack?.title || stats.topTrack?.title || "-"}</p>
                  </div>
                  <div className="p-3 rounded-2xl bg-black/25">
                    <p className="text-[10px] uppercase text-white/60">Genre</p>
                    <p className="text-sm font-bold truncate">{stats.topGenre}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleSaveSlide()}
                  className="min-h-[48px] px-4 rounded-2xl bg-white text-neutral-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download size={16} />
                  <span>{isId ? "Unduh PNG" : "Download PNG"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onSharePng()}
                  className="min-h-[48px] px-4 rounded-2xl bg-white/15 border border-white/25 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Share2 size={16} />
                  <span>{isId ? "Bagikan" : "Share"}</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer Save PNG + Download Gate Controls */}
      {slide > 0 && slide < SLIDE_COUNT - 1 && (
        <footer
          className="relative z-30 px-5 pb-4 flex items-center justify-between gap-3 shrink-0"
          style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom, 0px))" }}
        >
          <span className="text-[11px] font-mono text-white/60">
            {slide} / {SLIDE_COUNT - 1}
          </span>

          <div className="flex items-center gap-2">
            {gatePaused && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                className="px-3.5 min-h-[38px] rounded-full bg-white/15 border border-white/20 text-xs font-semibold cursor-pointer"
              >
                {isId ? "Lewati →" : "Skip →"}
              </button>
            )}
            <button
              type="button"
              onClick={(e) => void handleSaveSlide(e)}
              className="px-4 min-h-[38px] rounded-full bg-white text-neutral-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download size={14} />
              <span>{savedSlides.includes(slide) ? (isId ? "Tersimpan" : "Saved") : isId ? "Simpan PNG" : "Save PNG"}</span>
            </button>
          </div>
        </footer>
      )}
    </div>
  );
};
