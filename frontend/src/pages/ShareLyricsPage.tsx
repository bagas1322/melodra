import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import { SHARE_RATIOS, SOLID_LYRIC_SWATCHES } from "../data/constants";
import { extractCoverPalette, ExtractedPalette } from "../services/colorExtractor";
import {
  downloadCanvasPng,
  renderShareLyricsCanvas,
  shareCanvasImage,
} from "../services/exporter";
import { useMelodra } from "../store/useMelodraStore";
import { FontChoice, LyricCardStyle, ShareRatio } from "../types/music";
import { ChevronLeftIcon, DownloadIcon, ShareIcon } from "../components/common/Icons";
import { EmptyState } from "../components/common/StateViews";
import { LyricsVideoTab } from "../components/share/LyricsVideoTab";

export const ShareLyricsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { currentTrack, lyrics, settings, showToast } = useMelodra();
  const isId = settings.language === "id";

  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [outputMode, setOutputMode] = useState<"image" | "video">("image");
  const [cardStyle, setCardStyle] = useState<LyricCardStyle>("glass");
  const [ratio, setRatio] = useState<ShareRatio>(settings.defaultShareRatio);
  const [fontChoice, setFontChoice] = useState<FontChoice>(settings.font);
  const [customFont, setCustomFont] = useState<string>("DM Sans");
  const [solidSwatchIdx, setSolidSwatchIdx] = useState(0);

  const SHARE_FONTS = [
    { name: "DM Sans", family: "'DM Sans', sans-serif" },
    { name: "Syne", family: "'Syne', sans-serif" },
    { name: "Space Grotesk", family: "'Space Grotesk', sans-serif" },
    { name: "Playfair Display", family: "'Playfair Display', serif" },
    { name: "Fraunces", family: "'Fraunces', serif" },
    { name: "Instrument Serif", family: "'Instrument Serif', serif" },
    { name: "Bebas Neue", family: "'Bebas Neue', sans-serif" },
    { name: "Anton", family: "'Anton', sans-serif" },
    { name: "Caveat", family: "'Caveat', cursive" },
    { name: "JetBrains Mono", family: "'JetBrains Mono', monospace" },
  ];
  const activeFontFamily =
    SHARE_FONTS.find((f) => f.name === customFont)?.family || "'DM Sans', sans-serif";
  const [palette, setPalette] = useState<ExtractedPalette>({ primary: "#2C3A47", secondary: "#12171D" });
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!currentTrack?.cover) return;
    extractCoverPalette(currentTrack.cover).then(setPalette);
  }, [currentTrack?.cover]);

  const availableLines = useMemo(
    () => (lyrics?.lines || []).map((l) => l.text).filter((t) => t.trim().length > 0),
    [lyrics]
  );

  // Auto-select lyric line passed via double-tap/long-press from Now Playing (?line=...).
  useEffect(() => {
    const prefill = (searchParams.get("line") || "").trim().toLowerCase();
    if (!prefill || availableLines.length === 0) return;
    const matchIdx = availableLines.findIndex((l) => l.trim().toLowerCase() === prefill);
    if (matchIdx !== -1) {
      setSelectedIndices([matchIdx]);
    }
  }, [availableLines, searchParams]);

  const selectedLines = useMemo(
    () =>
      selectedIndices
        .slice()
        .sort((a, b) => a - b)
        .map((i) => availableLines[i])
        .filter(Boolean),
    [availableLines, selectedIndices]
  );

  const toggleLine = (idx: number) => {
    setSelectedIndices((prev) => {
      if (prev.includes(idx)) return prev.filter((i) => i !== idx);
      if (prev.length >= 4) {
        showToast(isId ? "Maksimal 4 baris lirik" : "Maximum 4 lyric lines");
        return prev;
      }
      return [...prev, idx];
    });
  };

  if (!currentTrack) {
    return (
      <div className="min-h-dvh max-w-2xl mx-auto px-4 py-8">
        <EmptyState
          title={isId ? "Tidak ada lagu aktif" : "No active track"}
          description={
            isId
              ? "Putar lagu terlebih dahulu untuk membagikan liriknya."
              : "Play a track first to share its lyrics."
          }
          actionLabel={isId ? "Kembali ke Beranda" : "Back to Home"}
          onAction={() => navigate("/home")}
        />
      </div>
    );
  }

  const solidColor = SOLID_LYRIC_SWATCHES[solidSwatchIdx] || SOLID_LYRIC_SWATCHES[0];

  const ratioClass =
    ratio === "9:16"
      ? "aspect-[9/16] max-w-[300px]"
      : ratio === "4:5"
        ? "aspect-[4/5] max-w-[330px]"
        : "aspect-square max-w-[330px]";

  const fontClass =
    fontChoice === "serif"
      ? "font-[Newsreader,Georgia,serif] italic font-medium"
      : fontChoice === "condensed"
        ? "font-['Barlow_Condensed','DM_Sans',sans-serif] font-bold"
        : "font-['DM_Sans',sans-serif] font-bold";

  const surfaceBackground =
    cardStyle === "pekat"
      ? solidColor.bg
      : `linear-gradient(155deg, ${palette.primary} 0%, ${palette.secondary} 100%)`;

  const textColor = cardStyle === "pekat" ? solidColor.text : "#FFFFFF";
  const mutedColor = cardStyle === "pekat" ? solidColor.muted : "rgba(255,255,255,0.72)";

  const handleSave = async () => {
    if (selectedLines.length === 0) {
      showToast(isId ? "Pilih 1 sampai 4 baris lirik dulu" : "Pick 1 to 4 lyric lines first");
      return;
    }
    setExporting(true);
    try {
      const canvas = await renderShareLyricsCanvas({
        track: currentTrack,
        lines: selectedLines,
        style: cardStyle,
        ratio,
        font: fontChoice,
        palette,
        solidColor,
        showWatermark: settings.showWatermark,
      });
      await downloadCanvasPng(canvas, `melodra-lyrics-${cardStyle}-${ratio.replace(":", "x")}.png`);
      showToast(isId ? "Kartu lirik tersimpan (PNG)" : "Lyric card saved (PNG)");
    } finally {
      setExporting(false);
    }
  };

  const handleShare = async () => {
    if (selectedLines.length === 0) {
      showToast(isId ? "Pilih 1 sampai 4 baris lirik dulu" : "Pick 1 to 4 lyric lines first");
      return;
    }
    setExporting(true);
    try {
      const canvas = await renderShareLyricsCanvas({
        track: currentTrack,
        lines: selectedLines,
        style: cardStyle,
        ratio,
        font: fontChoice,
        palette,
        solidColor,
        showWatermark: settings.showWatermark,
      });
      await shareCanvasImage(
        canvas,
        `melodra-lyrics-${cardStyle}-${ratio.replace(":", "x")}.png`,
        currentTrack.title,
        selectedLines.join(" / ")
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="min-h-dvh max-w-3xl mx-auto px-4 sm:px-6 pt-4 pb-12 flex flex-col gap-4"
      style={{
        paddingTop: "calc(0.9rem + env(safe-area-inset-top, 0px))",
        paddingBottom: "calc(2rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      {/* Header */}
      <header className="flex items-center gap-2.5">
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
            {isId ? "Bagikan Lirik" : "Share Lyrics"}
          </h1>
          <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
            {isId ? `${selectedIndices.length}/4 baris dipilih` : `${selectedIndices.length}/4 lines selected`}
          </p>
        </div>
      </header>

      {/* Dual-Mode Segmented Switcher: Gambar (PNG) | Video */}
      <div
        className="flex p-1 rounded-full border"
        style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
      >
        {(
          [
            { id: "image", label: isId ? "Gambar (PNG)" : "Image (PNG)" },
            { id: "video", label: "Video" },
          ] as const
        ).map((m) => {
          const active = outputMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setOutputMode(m.id)}
              className="relative flex-1 min-h-[38px] rounded-full text-xs font-bold cursor-pointer"
              style={{ color: active ? "var(--accent-ink)" : "var(--text-secondary)" }}
            >
              {active && (
                <motion.span
                  layoutId="share-lyrics-output-mode"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full"
                  style={{ backgroundColor: "var(--accent)" }}
                />
              )}
              <span className="relative z-10">{m.label}</span>
            </button>
          );
        })}
      </div>

      {outputMode === "video" ? (
        <LyricsVideoTab
          track={currentTrack}
          lines={lyrics?.lines || []}
          primaryColor={palette.primary}
          secondaryColor={palette.secondary}
          showWatermark={settings.showWatermark}
          isId={isId}
          onToast={showToast}
        />
      ) : (
        <>
      {/* Top controls: Gaya, Format, Font */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <div className="inline-flex p-1 rounded-lg border shrink-0" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
            {(
              [
                { id: "glass", label: "Glass" },
                { id: "pekat", label: isId ? "Pekat" : "Solid" },
                { id: "gradien", label: isId ? "Gradien" : "Gradient" },
              ] as const
            ).map((g) => {
              const active = cardStyle === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setCardStyle(g.id)}
                  className="relative px-3 min-h-[34px] rounded-md text-xs font-semibold cursor-pointer"
                  style={{ color: active ? "var(--accent-ink)" : "var(--text-secondary)" }}
                >
                  {active && (
                    <motion.span
                      layoutId="share-style-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-md"
                      style={{ backgroundColor: "var(--accent)" }}
                    />
                  )}
                  <span className="relative z-10">{g.label}</span>
                </button>
              );
            })}
          </div>

          <div className="inline-flex p-1 rounded-lg border shrink-0" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
            {SHARE_RATIOS.map((r) => {
              const active = ratio === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRatio(r.id)}
                  className="relative px-2.5 min-h-[34px] rounded-md text-[11px] font-semibold cursor-pointer"
                  style={{ color: active ? "var(--bg)" : "var(--text-secondary)" }}
                >
                  {active && (
                    <motion.span
                      layoutId="share-format-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-md"
                      style={{ backgroundColor: "var(--text-primary)" }}
                    />
                  )}
                  <span className="relative z-10">{r.id}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 max-w-full">
            {SHARE_FONTS.map((f) => {
              const active = customFont === f.name;
              return (
                <button
                  key={f.name}
                  type="button"
                  onClick={() => {
                    setCustomFont(f.name);
                    if (f.name.includes("Serif") || f.name === "Fraunces" || f.name === "Playfair Display") {
                      setFontChoice("serif");
                    } else if (f.name === "Bebas Neue" || f.name === "Anton") {
                      setFontChoice("condensed");
                    } else {
                      setFontChoice("sans");
                    }
                  }}
                  className="px-3 min-h-[34px] rounded-full border text-xs font-medium shrink-0 cursor-pointer"
                  style={{
                    fontFamily: f.family,
                    borderColor: active ? "var(--accent)" : "var(--border)",
                    backgroundColor: active ? "var(--surface-raised)" : "var(--surface)",
                    color: "var(--text-primary)",
                  }}
                >
                  {f.name}
                </button>
              );
            })}
          </div>

          {cardStyle === "pekat" && (
            <div className="flex items-center gap-2">
              {SOLID_LYRIC_SWATCHES.map((sw, idx) => (
                <button
                  key={sw.id}
                  type="button"
                  onClick={() => setSolidSwatchIdx(idx)}
                  aria-label={sw.label}
                  className="w-7 h-7 rounded-full border-2 cursor-pointer transition-transform active:scale-90"
                  style={{
                    backgroundColor: sw.bg,
                    borderColor: solidSwatchIdx === idx ? "var(--accent)" : "var(--border)",
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live Lyric Card Preview */}
      <div className="flex justify-center py-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${cardStyle}-${ratio}-${fontChoice}-${solidSwatchIdx}`}
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            className={`w-full ${ratioClass} rounded-2xl overflow-hidden flex flex-col justify-between p-4`}
            style={{ background: surfaceBackground }}
          >
            <div
              className="flex-1 rounded-xl flex flex-col justify-between p-4"
              style={
                cardStyle === "glass"
                  ? {
                      backgroundColor: "rgba(255, 255, 255, 0.13)",
                      backdropFilter: "blur(14px)",
                      border: "1px solid rgba(255, 255, 255, 0.25)",
                    }
                  : undefined
              }
            >
              {/* Header: cover + title/artist */}
              <div className="flex items-center gap-3">
                <img
                  src={currentTrack.cover}
                  alt={currentTrack.title}
                  className="w-11 h-11 rounded-lg object-cover shrink-0 border"
                  style={{ borderColor: "rgba(255,255,255,0.22)" }}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold truncate leading-tight" style={{ color: textColor }}>
                    {currentTrack.title}
                  </p>
                  <p className="text-xs truncate mt-0.5" style={{ color: mutedColor }}>
                    {currentTrack.artist}
                  </p>
                </div>
              </div>

              {/* Lyrics center focus */}
              <div
                className={`my-auto py-5 space-y-2 ${fontClass}`}
                style={{ color: textColor, fontFamily: activeFontFamily }}
              >
                {selectedLines.length === 0 ? (
                  <p className="text-lg opacity-60">
                    {isId ? "Pilih 1–4 baris lirik di bawah..." : "Select 1–4 lyric lines below..."}
                  </p>
                ) : (
                  selectedLines.map((line, i) => (
                    <p key={i} className="text-xl sm:text-2xl leading-snug">
                      {line}
                    </p>
                  ))
                )}
              </div>

              {/* Footer watermark */}
              <div
                className="flex items-center justify-between pt-3 border-t text-[10px] font-bold uppercase tracking-widest"
                style={{
                  borderColor:
                    cardStyle === "pekat" && solidColor.text === "#181614"
                      ? "rgba(24,22,20,0.16)"
                      : "rgba(255,255,255,0.2)",
                  color: mutedColor,
                }}
              >
                <span>{currentTrack.genre}</span>
                {settings.showWatermark && <span style={{ color: textColor }}>MELODRA</span>}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Export actions */}
      <div className="flex items-center justify-center gap-3 max-w-[330px] w-full mx-auto">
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

      {/* Lyric picker */}
      <section className="space-y-2.5 max-w-xl w-full mx-auto pt-1">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? `Pilih Baris Lirik (${selectedIndices.length}/4)` : `Pick Lyric Lines (${selectedIndices.length}/4)`}
        </h2>
        {availableLines.length === 0 ? (
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            {isId ? "Lirik belum tersedia untuk lagu ini." : "No lyrics available for this track."}
          </p>
        ) : (
          <div
            className="max-h-60 overflow-y-auto rounded-xl border p-2 space-y-1"
            style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
          >
            {availableLines.map((line, idx) => {
              const chosen = selectedIndices.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleLine(idx)}
                  className="w-full text-left px-3 py-2.5 rounded-lg text-sm cursor-pointer transition-colors"
                  style={{
                    backgroundColor: chosen ? "var(--accent)" : "transparent",
                    color: chosen ? "var(--accent-ink)" : "var(--text-primary)",
                  }}
                >
                  {line}
                </button>
              );
            })}
          </div>
        )}
      </section>
        </>
      )}
    </motion.div>
  );
};
