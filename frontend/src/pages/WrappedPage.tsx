import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Play, X } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CARD_THEMES } from "../data/constants";
import {
  downloadCanvasPng,
  renderWrappedCanvas,
  shareCanvasImage,
  WrappedStats,
} from "../services/exporter";
import { useMelodra } from "../store/useMelodraStore";
import { CardThemeId } from "../types/music";
import { ChevronLeftIcon, DownloadIcon, ShareIcon } from "../components/common/Icons";

type PeriodMode = "1m" | "3m" | "6m" | "custom" | "year";

export const WrappedPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialPeriod: PeriodMode = searchParams.get("period") === "year" ? "year" : "1m";
  const { history, likes, playlists, profile, settings, showToast } = useMelodra();
  const isId = settings.language === "id";

  const [period, setPeriod] = useState<PeriodMode>(initialPeriod);
  const [customMonth, setCustomMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [themeId, setThemeId] = useState<CardThemeId>(
    CARD_THEMES.some((t) => t.id === settings.defaultShareTheme)
      ? settings.defaultShareTheme
      : CARD_THEMES[0].id
  );
  const [exporting, setExporting] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [storySlide, setStorySlide] = useState(0);

  const STORY_SLIDE_COUNT = 6;
  const STORY_DURATION_MS = 6500;

  useEffect(() => {
    if (!storyOpen) return;
    const timer = window.setInterval(() => {
      setStorySlide((prev) => {
        if (prev >= STORY_SLIDE_COUNT - 1) {
          setStoryOpen(false);
          return 0;
        }
        return prev + 1;
      });
    }, STORY_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [storyOpen]);

  const topTracksList = useMemo(() => {
    const map = new Map<string, { id: string; title: string; artist: string; cover: string; plays: number }>();
    history.forEach(({ track }) => {
      const existing = map.get(track.id);
      if (existing) existing.plays += 1;
      else map.set(track.id, { id: track.id, title: track.title, artist: track.artist, cover: track.cover, plays: 1 });
    });
    return Array.from(map.values())
      .sort((a, b) => b.plays - a.plays)
      .slice(0, 5);
  }, [history]);

  const selectedTheme = CARD_THEMES.find((t) => t.id === themeId) || CARD_THEMES[0];
  const isLightAppTheme =
    settings.theme === "warm-paper" ||
    settings.theme === "pure-mist" ||
    settings.theme === "matcha-paper" ||
    settings.theme === "blush-stone";

  const stats: WrappedStats = useMemo(() => {
    const now = new Date();
    const filtered = history.filter((h) => {
      const d = new Date(h.playedAt);
      if (period === "year") {
        return d.getFullYear() === now.getFullYear();
      }
      if (period === "custom") {
        const [y, m] = customMonth.split("-").map(Number);
        return d.getFullYear() === y && d.getMonth() + 1 === m;
      }
      const monthsBack = period === "1m" ? 1 : period === "3m" ? 3 : 6;
      const cutoff = new Date(now.getFullYear(), now.getMonth() - (monthsBack - 1), 1);
      return d >= cutoff;
    });

    const fmtMonth = (date: Date) =>
      new Intl.DateTimeFormat(isId ? "id-ID" : "en-US", { month: "long", year: "numeric" }).format(date);

    let periodLabel = fmtMonth(now);
    if (period === "3m") periodLabel = isId ? "3 Bulan Terakhir" : "Last 3 Months";
    else if (period === "6m") periodLabel = isId ? "6 Bulan Terakhir" : "Last 6 Months";
    else if (period === "year") periodLabel = `${now.getFullYear()}`;
    else if (period === "custom") {
      const [y, m] = customMonth.split("-").map(Number);
      if (y && m) periodLabel = fmtMonth(new Date(y, m - 1, 1));
    }

    const totalMinutes = Math.round(filtered.reduce((sum, h) => sum + (h.secondsListened || 0), 0) / 60);
    const trackCounts = new Map<string, { title: string; artist: string; cover: string; plays: number }>();
    const artistCounts = new Map<string, number>();
    const genreCounts = new Map<string, number>();

    filtered.forEach(({ track }) => {
      const existing = trackCounts.get(track.id);
      if (existing) existing.plays += 1;
      else trackCounts.set(track.id, { title: track.title, artist: track.artist, cover: track.cover, plays: 1 });
      artistCounts.set(track.artist, (artistCounts.get(track.artist) || 0) + 1);
      if (track.genre) genreCounts.set(track.genre, (genreCounts.get(track.genre) || 0) + 1);
    });

    const topTrack = Array.from(trackCounts.values()).sort((a, b) => b.plays - a.plays)[0] || null;
    const topArtists = Array.from(artistCounts.entries())
      .map(([name, plays]) => ({ name, plays }))
      .sort((a, b) => b.plays - a.plays);
    const topGenre = Array.from(genreCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || "-";

    return {
      periodLabel,
      totalPlays: filtered.length,
      totalMinutes,
      topTrack,
      topArtist: topArtists[0] || null,
      topGenre,
      topArtists,
    };
  }, [customMonth, history, isId, period]);

  const accentInk =
    selectedTheme.id === "neon" ||
    selectedTheme.id === "mono" ||
    selectedTheme.id === "rose" ||
    selectedTheme.id === "grape" ||
    selectedTheme.id === "sunset"
      ? "#111110"
      : "#FFFFFF";

  const fontClass =
    selectedTheme.fontStyle === "serif"
      ? "font-[Newsreader,Georgia,serif]"
      : selectedTheme.fontStyle === "condensed"
        ? "font-['Barlow_Condensed','DM_Sans',sans-serif]"
        : "font-['DM_Sans',sans-serif]";

  const handleSave = async () => {
    setExporting(true);
    try {
      const canvas = await renderWrappedCanvas({
        stats,
        themeId,
        userName: profile.name,
        showWatermark: settings.showWatermark,
      });
      await downloadCanvasPng(canvas, `melodra-wrapped-${themeId}-${period}.png`);
      showToast(isId ? "Kartu Wrapped tersimpan (PNG)" : "Wrapped card saved (PNG)");
    } finally {
      setExporting(false);
    }
  };

  const handleShare = async () => {
    setExporting(true);
    try {
      const canvas = await renderWrappedCanvas({
        stats,
        themeId,
        userName: profile.name,
        showWatermark: settings.showWatermark,
      });
      const result = await shareCanvasImage(
        canvas,
        `melodra-wrapped-${themeId}-${period}.png`,
        `Melodra Wrapped ${stats.periodLabel}`,
        `${stats.totalPlays} ${isId ? "lagu diputar di Melodra" : "tracks played on Melodra"}`
      );
      if (result === "downloaded") {
        showToast(isId ? "PNG diunduh karena share belum didukung browser ini" : "PNG downloaded");
      }
    } finally {
      setExporting(false);
    }
  };

  const periodTabs: { id: PeriodMode; label: string }[] = [
    { id: "1m", label: isId ? "1 Bulan" : "1M" },
    { id: "3m", label: isId ? "3 Bulan" : "3M" },
    { id: "6m", label: isId ? "6 Bulan" : "6M" },
    { id: "custom", label: isId ? "Atur Bulan" : "Custom" },
    { id: "year", label: isId ? "Tahun Ini" : "This Year" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="min-h-dvh max-w-3xl mx-auto px-4 sm:px-6 pt-4 pb-10 flex flex-col gap-4"
      style={{
        paddingTop: "calc(0.9rem + env(safe-area-inset-top, 0px))",
        paddingBottom: "calc(1.75rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => navigate(-1)}
            aria-label="Kembali"
            className="w-11 h-11 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
          >
            <ChevronLeftIcon size={20} />
          </motion.button>
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold truncate" style={{ color: "var(--text-primary)" }}>
              Wrapped Studio
            </h1>
            <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
              {stats.periodLabel}
            </p>
          </div>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={() => {
            setStorySlide(0);
            setStoryOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-full border text-xs font-semibold shrink-0 cursor-pointer"
          style={{
            borderColor: "var(--accent)",
            backgroundColor: "var(--surface)",
            color: "var(--accent)",
          }}
        >
          <Play size={13} fill="currentColor" />
          <span>Story</span>
        </motion.button>
      </header>

      {/* Period selector — clean, zero smudge shadow */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
        {periodTabs.map((opt) => {
          const active = period === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPeriod(opt.id)}
              className="relative shrink-0 px-4 min-h-[38px] rounded-full border text-xs font-semibold cursor-pointer transition-colors"
              style={{
                borderColor: active ? "var(--text-primary)" : "var(--border)",
                color: active ? "var(--bg)" : "var(--text-primary)",
                backgroundColor: active ? "var(--text-primary)" : "var(--surface)",
              }}
            >
              {active && (
                <motion.span
                  layoutId="wrapped-period-selector"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full"
                  style={{ backgroundColor: "var(--text-primary)" }}
                />
              )}
              <span className="relative z-10">{opt.label}</span>
            </button>
          );
        })}
      </div>

      {period === "custom" && (
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={customMonth}
            onChange={(e) => setCustomMonth(e.target.value)}
            className="px-3 min-h-[40px] rounded-lg border text-xs font-medium"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border)",
              color: "var(--text-primary)",
            }}
          />
        </div>
      )}

      {/* 7 Bold Color Themes horizontal pill strip — visible dots on light & dark themes */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
        {CARD_THEMES.map((t) => {
          const active = t.id === themeId;
          const dotColor = t.id === "mono" && !active && isLightAppTheme ? "#181816" : t.dot;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setThemeId(t.id)}
              className="relative shrink-0 inline-flex items-center gap-2 px-3.5 min-h-[38px] rounded-full border text-xs font-semibold cursor-pointer transition-transform active:scale-95"
              style={{
                backgroundColor: active ? t.bg : "var(--surface)",
                borderColor: active ? (t.id === "mono" ? "var(--text-primary)" : t.dot) : "var(--border)",
                color: active ? t.text : "var(--text-primary)",
              }}
            >
              <span
                className="w-3 h-3 rounded-full shrink-0 border"
                style={{
                  backgroundColor: dotColor,
                  borderColor: isLightAppTheme ? "rgba(0,0,0,0.16)" : "rgba(255,255,255,0.22)",
                }}
              />
              <span>{t.name}</span>
            </button>
          );
        })}
      </div>

      {/* Live Wrapped Poster Card Preview */}
      <div className="flex-1 flex items-center justify-center py-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${themeId}-${period}-${customMonth}`}
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            className={`w-full max-w-[332px] aspect-[9/16] rounded-2xl overflow-hidden flex flex-col justify-between p-5 border-2 ${fontClass}`}
            style={{
              backgroundColor: selectedTheme.bg,
              borderColor: selectedTheme.border,
              color: selectedTheme.text,
            }}
          >
            <div className="space-y-3">
              <div
                className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest pb-2.5 border-b"
                style={{ borderColor: selectedTheme.border }}
              >
                <span style={{ color: selectedTheme.muted }}>{stats.periodLabel}</span>
                {settings.showWatermark && (
                  <span style={{ color: selectedTheme.accent }}>MELODRA</span>
                )}
              </div>

              <div>
                <h2 className="text-5xl font-bold leading-[0.88] tracking-tight">Wrapped</h2>
                <p className="text-xs mt-1.5" style={{ color: selectedTheme.muted }}>
                  {profile.name}
                </p>
              </div>

              <div className="grid grid-cols-12 gap-2.5 items-stretch">
                <div
                  className="col-span-7 aspect-square rounded-xl overflow-hidden border"
                  style={{ borderColor: selectedTheme.border, backgroundColor: selectedTheme.surface }}
                >
                  {stats.topTrack?.cover ? (
                    <img
                      src={stats.topTrack.cover}
                      alt={stats.topTrack.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center text-[10px] px-2 text-center"
                      style={{ color: selectedTheme.muted }}
                    >
                      {isId ? "Belum ada cover" : "No cover"}
                    </div>
                  )}
                </div>
                <div className="col-span-5 flex flex-col gap-2">
                  <div
                    className="flex-1 rounded-xl p-2.5 flex flex-col justify-between"
                    style={{ backgroundColor: selectedTheme.accent, color: accentInk }}
                  >
                    <span className="text-[9px] font-bold uppercase tracking-wider opacity-80">
                      {isId ? "Putar" : "Plays"}
                    </span>
                    <span className="text-3xl font-bold leading-none tabular-nums">
                      {stats.totalPlays}
                    </span>
                  </div>
                  <div
                    className="flex-1 rounded-xl p-2.5 flex flex-col justify-between border"
                    style={{ backgroundColor: selectedTheme.surface, borderColor: selectedTheme.border }}
                  >
                    <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: selectedTheme.muted }}>
                      {isId ? "Menit" : "Mins"}
                    </span>
                    <span className="text-2xl font-bold leading-none tabular-nums">
                      {stats.totalMinutes}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-3">
              <div className="flex items-center justify-between text-xs border-y py-2" style={{ borderColor: selectedTheme.border }}>
                <span className="uppercase tracking-wider font-bold text-[9px]" style={{ color: selectedTheme.muted }}>
                  {isId ? "Genre Dominan" : "Top Genre"}
                </span>
                <span className="font-bold" style={{ color: selectedTheme.accent }}>
                  {stats.topGenre}
                </span>
              </div>

              <div>
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: selectedTheme.muted }}>
                  01 / Top Track
                </p>
                <p className="text-lg font-bold truncate leading-snug mt-0.5">
                  {stats.topTrack ? stats.topTrack.title : isId ? "Belum ada data" : "No data yet"}
                </p>
                <p className="text-xs truncate" style={{ color: selectedTheme.muted }}>
                  {stats.topTrack ? stats.topTrack.artist : "-"}
                </p>
              </div>

              <div className="space-y-1 pt-2 border-t" style={{ borderColor: selectedTheme.border }}>
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: selectedTheme.muted }}>
                  02 / Top Artist
                </p>
                {stats.topArtists.length === 0 ? (
                  <p className="text-xs" style={{ color: selectedTheme.muted }}>-</p>
                ) : (
                  stats.topArtists.slice(0, 3).map((a, i) => (
                    <div key={a.name + i} className="flex items-center justify-between text-xs font-semibold">
                      <span className="truncate pr-2">
                        {String(i + 1).padStart(2, "0")} {a.name}
                      </span>
                      <span className="tabular-nums" style={{ color: selectedTheme.accent }}>
                        {a.plays}x
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Export actions directly below preview */}
      <div className="flex items-center justify-center gap-3 max-w-[332px] w-full mx-auto">
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          disabled={exporting}
          onClick={() => void handleSave()}
          className="flex-1 inline-flex items-center justify-center gap-2 px-4 min-h-[48px] rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
          style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
        >
          <DownloadIcon size={18} />
          <span>{isId ? "Simpan PNG" : "Save PNG"}</span>
        </motion.button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          disabled={exporting}
          onClick={() => void handleShare()}
          className="flex-1 inline-flex items-center justify-center gap-2 px-4 min-h-[48px] rounded-xl border text-sm font-semibold cursor-pointer disabled:opacity-60"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
        >
          <ShareIcon size={18} />
          <span>{isId ? "Bagikan" : "Share"}</span>
        </motion.button>
      </div>

      {/* Interactive Story Recap Overlay */}
      <AnimatePresence>
        {storyOpen && (
          <motion.div
            key="wrapped-story-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] h-[100dvh] w-full flex flex-col justify-between p-5"
            style={{
              backgroundColor: selectedTheme.bg,
              color: selectedTheme.text,
              paddingTop: "calc(1rem + env(safe-area-inset-top, 0px))",
              paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))",
            }}
          >
            {/* Top progress bars & close */}
            <div className="space-y-3 relative z-10">
              <div className="grid grid-cols-6 gap-1.5">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-1 rounded-full overflow-hidden bg-white/20">
                    <motion.div
                      key={`${i}-${storySlide}`}
                      initial={{ width: i < storySlide ? "100%" : "0%" }}
                      animate={{ width: i <= storySlide ? "100%" : "0%" }}
                      transition={{ duration: i === storySlide ? STORY_DURATION_MS / 1000 : 0.2, ease: "linear" }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: selectedTheme.accent }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-widest" style={{ color: selectedTheme.muted }}>
                  {stats.periodLabel} · MELODRA
                </span>
                <button
                  type="button"
                  onClick={() => setStoryOpen(false)}
                  aria-label="Tutup Story"
                  className="w-9 h-9 rounded-full flex items-center justify-center bg-black/30 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Slide body */}
            <div
              className="flex-1 flex flex-col items-center justify-center text-center max-w-sm mx-auto w-full px-4 cursor-pointer"
              onClick={() => {
                if (storySlide >= STORY_SLIDE_COUNT - 1) setStoryOpen(false);
                else setStorySlide((s) => s + 1);
              }}
            >
              <AnimatePresence mode="wait">
                {storySlide === 0 && (
                  <motion.div
                    key="slide-intro"
                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 1.04, y: -16 }}
                    transition={{ type: "spring", stiffness: 260, damping: 24 }}
                    className="space-y-3"
                  >
                    <p className="text-xs font-bold uppercase tracking-widest" style={{ color: selectedTheme.accent }}>
                      {profile.name}
                    </p>
                    <h2 className="font-display text-6xl font-bold leading-none tracking-tight">
                      Wrapped
                    </h2>
                    <p className="text-sm" style={{ color: selectedTheme.muted }}>
                      {isId ? "Perjalanan musikmu siap diputar." : "Your listening journey recap."}
                    </p>
                  </motion.div>
                )}

                {storySlide === 1 && (
                  <motion.div
                    key="slide-stats"
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -16 }}
                    transition={{ type: "spring", stiffness: 260, damping: 24 }}
                    className="space-y-6"
                  >
                    <div>
                      <p className="text-xs uppercase tracking-widest" style={{ color: selectedTheme.muted }}>
                        {isId ? "Total Putar" : "Total Plays"}
                      </p>
                      <motion.p
                        initial={{ scale: 0.7 }}
                        animate={{ scale: 1 }}
                        transition={{ type: "spring", stiffness: 240, damping: 18 }}
                        className="font-display text-7xl font-bold tabular-nums mt-1"
                        style={{ color: selectedTheme.accent }}
                      >
                        {stats.totalPlays}
                      </motion.p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-widest" style={{ color: selectedTheme.muted }}>
                        {isId ? "Menit Mendengarkan" : "Minutes Listened"}
                      </p>
                      <p className="font-display text-5xl font-bold tabular-nums mt-1">
                        {stats.totalMinutes}
                      </p>
                    </div>
                  </motion.div>
                )}

                {storySlide === 2 && (
                  <motion.div
                    key="slide-top-tracks"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -14 }}
                    transition={{ type: "spring", stiffness: 260, damping: 24 }}
                    className="space-y-4 w-full text-left"
                  >
                    <p className="text-xs font-bold uppercase tracking-widest text-center" style={{ color: selectedTheme.accent }}>
                      {isId ? "Lagu Paling Sering Didengar" : "Your Top Songs"}
                    </p>
                    <div className="space-y-2.5">
                      {topTracksList.length === 0 ? (
                        <p className="text-sm text-center" style={{ color: selectedTheme.muted }}>-</p>
                      ) : (
                        topTracksList.map((t, idx) => (
                          <motion.div
                            key={t.id}
                            initial={{ opacity: 0, x: -16 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: idx * 0.1 }}
                            className="flex items-center gap-3 p-2 rounded-xl border"
                            style={{ backgroundColor: selectedTheme.surface, borderColor: selectedTheme.border }}
                          >
                            <span className="w-5 text-xs font-bold tabular-nums text-center" style={{ color: selectedTheme.accent }}>
                              {idx + 1}
                            </span>
                            <img src={t.cover} alt={t.title} className="w-10 h-10 rounded-lg object-cover shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold truncate">{t.title}</p>
                              <p className="text-[11px] truncate" style={{ color: selectedTheme.muted }}>{t.artist}</p>
                            </div>
                            <span className="text-[11px] font-bold tabular-nums" style={{ color: selectedTheme.accent }}>
                              {t.plays}x
                            </span>
                          </motion.div>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}

                {storySlide === 3 && (
                  <motion.div
                    key="slide-artist"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ type: "spring", stiffness: 260, damping: 24 }}
                    className="space-y-4 w-full"
                  >
                    <p className="text-xs font-bold uppercase tracking-widest" style={{ color: selectedTheme.accent }}>
                      {isId ? "Artis Teratas" : "Top Artists"}
                    </p>
                    <h3 className="font-display text-4xl font-bold leading-tight">
                      {stats.topArtist?.name || "-"}
                    </h3>
                    <p className="text-sm font-semibold" style={{ color: selectedTheme.muted }}>
                      {isId ? "Genre Dominan: " : "Top Genre: "} {stats.topGenre}
                    </p>
                    <div className="space-y-1.5 pt-2">
                      {stats.topArtists.slice(0, 4).map((a, i) => (
                        <div key={a.name + i} className="flex items-center justify-between text-xs px-3 py-2 rounded-lg" style={{ backgroundColor: selectedTheme.surface }}>
                          <span className="font-semibold truncate">{i + 1}. {a.name}</span>
                          <span className="tabular-nums font-bold" style={{ color: selectedTheme.accent }}>{a.plays}x</span>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {storySlide === 4 && (
                  <motion.div
                    key="slide-likes"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -14 }}
                    transition={{ type: "spring", stiffness: 260, damping: 24 }}
                    className="space-y-4 w-full text-left"
                  >
                    <p className="text-xs font-bold uppercase tracking-widest text-center" style={{ color: selectedTheme.accent }}>
                      {isId ? "Lagu yang Kamu Sukai" : "Liked Songs"}
                    </p>
                    <p className="text-center font-display text-5xl font-bold tabular-nums">
                      {likes.length}
                    </p>
                    <div className="space-y-2">
                      {likes.slice(0, 4).map((t, idx) => (
                        <motion.div
                          key={t.id}
                          initial={{ opacity: 0, x: 16 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: idx * 0.1 }}
                          className="flex items-center gap-3 p-2 rounded-xl border"
                          style={{ backgroundColor: selectedTheme.surface, borderColor: selectedTheme.border }}
                        >
                          <img src={t.cover} alt={t.title} className="w-10 h-10 rounded-lg object-cover shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold truncate">{t.title}</p>
                            <p className="text-[11px] truncate" style={{ color: selectedTheme.muted }}>{t.artist}</p>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {storySlide === 5 && (
                  <motion.div
                    key="slide-playlists"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -14 }}
                    transition={{ type: "spring", stiffness: 260, damping: 24 }}
                    className="space-y-4 w-full text-left"
                  >
                    <p className="text-xs font-bold uppercase tracking-widest text-center" style={{ color: selectedTheme.accent }}>
                      {isId ? "Playlist Koleksi Kamu" : "Your Playlists"}
                    </p>
                    <p className="text-center font-display text-5xl font-bold tabular-nums">
                      {playlists.length}
                    </p>
                    <div className="space-y-2">
                      {playlists.slice(0, 4).map((pl, idx) => {
                        const cover = pl.coverDataUrl || pl.coverUrl || pl.tracks[0]?.cover || "";
                        return (
                          <motion.div
                            key={pl.id}
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.1 }}
                            className="flex items-center gap-3 p-2 rounded-xl border"
                            style={{ backgroundColor: selectedTheme.surface, borderColor: selectedTheme.border }}
                          >
                            {cover ? (
                              <img src={cover} alt={pl.name} className="w-10 h-10 rounded-lg object-cover shrink-0" />
                            ) : (
                              <div className="w-10 h-10 rounded-lg shrink-0" style={{ backgroundColor: pl.coverColor || selectedTheme.accent }} />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold truncate">{pl.name}</p>
                              <p className="text-[11px] truncate" style={{ color: selectedTheme.muted }}>
                                {pl.tracks.length} {isId ? "lagu" : "tracks"}
                              </p>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <p className="text-center text-[11px]" style={{ color: selectedTheme.muted }}>
              {isId ? "Ketuk layar untuk lanjut" : "Tap anywhere to continue"}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
