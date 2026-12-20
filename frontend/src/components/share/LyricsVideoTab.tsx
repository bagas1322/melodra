import React, { useEffect, useMemo, useRef, useState } from "react";
import { Download, Play, Share2, Square, X } from "lucide-react";
import { FORMAT_DURATION } from "../../data/constants";
import { audioEngine } from "../../services/audioEngine";
import { resolveAudioSource } from "../../services/audioResolver";
import { useMelodra } from "../../store/useMelodraStore";
import {
  createBlurredCoverCache,
  drawLyricsVideoFrame,
  ExportedLyricsVideo,
  exportLyricsVideo,
  getVideoDimensions,
  loadCoverImageSafe,
  LyricsVideoOptions,
  VideoBgStyle,
  VideoFontWeight,
  VideoLayoutPreset,
} from "../../services/lyricsVideoExporter";
import { LyricLine, ShareRatio, Track } from "../../types/music";

interface LyricsVideoTabProps {
  track: Track;
  lines: LyricLine[];
  primaryColor: string;
  secondaryColor: string;
  showWatermark: boolean;
  isId: boolean;
  onToast: (msg: string) => void;
}

const FONT_OPTIONS = [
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

const WEIGHT_OPTIONS: { value: VideoFontWeight; labelId: string; labelEn: string }[] = [
  { value: 400, labelId: "Biasa", labelEn: "Regular" },
  { value: 500, labelId: "Sedang", labelEn: "Medium" },
  { value: 700, labelId: "Tebal", labelEn: "Bold" },
  { value: 900, labelId: "Sangat Tebal", labelEn: "Black" },
];

export const LyricsVideoTab: React.FC<LyricsVideoTabProps> = ({
  track,
  lines,
  primaryColor,
  secondaryColor,
  showWatermark,
  isId,
  onToast,
}) => {
  const { activeEngine } = useMelodra();
  const [layout, setLayout] = useState<VideoLayoutPreset>("focus");
  const [bgStyle, setBgStyle] = useState<VideoBgStyle>("blur");
  const [ratio, setRatio] = useState<ShareRatio>("9:16");
  const [fontName, setFontName] = useState("DM Sans");
  const [fontWeight, setFontWeight] = useState<VideoFontWeight>(700);
  const [startTime, setStartTime] = useState(0);
  const [clipDuration, setClipDuration] = useState(15);
  const [isPreviewing, setIsPreviewing] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [exported, setExported] = useState<ExportedLyricsVideo | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const coverImgRef = useRef<HTMLImageElement | null>(null);
  const blurredCacheRef = useRef<HTMLCanvasElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const maxStart = Math.max(0, (track.duration || 180) - 10);
  const fontFamily = FONT_OPTIONS.find((f) => f.name === fontName)?.family || "'DM Sans', sans-serif";

  const opts: LyricsVideoOptions = useMemo(
    () => ({
      track,
      lines,
      layout,
      bgStyle,
      ratio,
      fontFamily,
      fontWeight,
      startTime,
      clipDuration,
      primaryColor,
      secondaryColor,
      showWatermark,
    }),
    [bgStyle, clipDuration, fontFamily, fontWeight, layout, lines, primaryColor, ratio, secondaryColor, showWatermark, startTime, track]
  );

  // Load cover image once with crossOrigin="anonymous" & cache blurred canvas
  useEffect(() => {
    void loadCoverImageSafe(track.cover).then((img) => {
      coverImgRef.current = img;
      const { w, h } = getVideoDimensions(ratio, true);
      blurredCacheRef.current = createBlurredCoverCache(img, w, h);
    });
  }, [track.cover, ratio]);

  // Live canvas preview loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || exported) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { w, h } = getVideoDimensions(ratio, true);
    canvas.width = w;
    canvas.height = h;

    let raf = 0;
    const started = performance.now();

    const draw = (now: number) => {
      const elapsed = isPreviewing ? ((now - started) / 1000) % Math.max(1, clipDuration) : 1.2;
      drawLyricsVideoFrame(ctx, w, h, opts, elapsed, coverImgRef.current, blurredCacheRef.current);
      if (isPreviewing) {
        raf = window.requestAnimationFrame(draw);
      }
    };

    draw(performance.now());
    return () => window.cancelAnimationFrame(raf);
  }, [clipDuration, exported, isPreviewing, opts, ratio]);

  const handleTogglePreview = () => {
    if (isPreviewing) {
      setIsPreviewing(false);
      return;
    }
    try {
      audioEngine.seek(startTime);
      void audioEngine.play().catch(() => {});
    } catch {
      // ignore
    }
    setIsPreviewing(true);
  };

  const handleExport = async () => {
    if (exporting) return;
    setIsPreviewing(false);
    setExported(null);
    setExporting(true);
    setProgress(0);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      audioEngine.seek(startTime);
      void audioEngine.play().catch(() => {});
    } catch {
      // ignore
    }

    try {
      // If currently on YouTube IFrame fallback, attempt one fast direct stream resolve for export audio
      let fallbackUrl: string | undefined;
      if (activeEngine === "iframe") {
        try {
          const resolved = await resolveAudioSource(track, "standard");
          if (resolved?.mode === "stream" && resolved.streamUrl) {
            fallbackUrl = resolved.streamUrl;
          }
        } catch {
          fallbackUrl = undefined;
        }
      }

      const result = await exportLyricsVideo(
        opts,
        activeEngine === "iframe" ? null : audioEngine.element,
        setProgress,
        controller.signal,
        fallbackUrl
      );
      setExported(result);
      if (result.hasAudio) {
        onToast(isId ? "Video lirik dengan suara siap disimpan!" : "Lyrics video with audio ready!");
      } else {
        onToast(
          isId
            ? "Video selesai tanpa suara (fallback YouTube / pembatasan CORS)."
            : "Video exported without audio (YouTube fallback / CORS limit)."
        );
      }
    } catch (err) {
      if ((err as Error).message !== "Dibatalkan") {
        onToast(isId ? "Gagal membuat video lirik." : "Could not export video.");
      }
    } finally {
      setExporting(false);
      abortRef.current = null;
    }
  };

  const downloadFile = () => {
    if (!exported) return;
    const a = document.createElement("a");
    a.href = exported.url;
    a.download = `melodra-${track.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "lyric"}.${exported.ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const shareWithTarget = async (targetLabel: string) => {
    if (!exported) return;
    try {
      const file = new File(
        [exported.blob],
        `melodra-${track.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "lyric"}.${exported.ext}`,
        { type: exported.mimeType }
      );
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `${track.title} · Melodra`,
          text: `${track.title} - ${track.artist}`,
        });
        return;
      }
    } catch {
      // Fall back to download + tip
    }
    downloadFile();
    onToast(
      isId
        ? `Video diunduh! Buka ${targetLabel} untuk mengunggahnya.`
        : `Video downloaded! Open ${targetLabel} to post it.`
    );
  };

  if (exported) {
    return (
      <div className="space-y-4">
        {!exported.hasAudio && (
          <p
            className="text-[11px] leading-relaxed px-3.5 py-2.5 rounded-xl border"
            style={{
              borderColor: "var(--accent)",
              backgroundColor: "var(--surface)",
              color: "var(--text-primary)",
            }}
          >
            {isId
              ? "Video ini diekspor tanpa suara karena lagu sedang memakai YouTube fallback atau pembatasan CORS browser. Kamu bisa menambahkan audio langsung di IG/TikTok."
              : "This video was exported without audio due to YouTube fallback or browser CORS limits. You can add the audio inside IG/TikTok."}
          </p>
        )}
        <div className="flex justify-center">
          <video
            src={exported.url}
            controls
            playsInline
            autoPlay
            loop
            className="max-h-[52dvh] rounded-2xl border shadow-2xl bg-black"
            style={{ borderColor: "var(--border)" }}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={downloadFile}
            className="min-h-[46px] px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            <Download size={15} />
            <span>{isId ? "Simpan ke Galeri" : "Save Video"}</span>
          </button>
          <button
            type="button"
            onClick={() => void shareWithTarget("Status WA")}
            className="min-h-[46px] px-4 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
          >
            <Share2 size={15} />
            <span>Status WA</span>
          </button>
          <button
            type="button"
            onClick={() => void shareWithTarget("Instagram")}
            className="min-h-[46px] px-4 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
          >
            <Share2 size={15} />
            <span>Instagram</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            URL.revokeObjectURL(exported.url);
            setExported(null);
          }}
          className="w-full min-h-[40px] rounded-xl border text-xs font-medium cursor-pointer"
          style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
        >
          {isId ? "← Edit Ulang Video" : "← Back to Editor"}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Live Canvas Preview */}
      <div className="flex flex-col items-center gap-2.5">
        <canvas
          ref={canvasRef}
          className="max-h-[46dvh] w-auto rounded-2xl border shadow-2xl"
          style={{ borderColor: "var(--border)" }}
        />
        <button
          type="button"
          onClick={handleTogglePreview}
          className="px-4 min-h-[38px] rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
        >
          {isPreviewing ? <Square size={12} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
          <span>{isPreviewing ? (isId ? "Hentikan Preview" : "Stop Preview") : isId ? "Putar Preview (Test)" : "Play Preview"}</span>
        </button>
      </div>

      {/* Controls */}
      <div className="space-y-3 p-4 rounded-2xl border melodra-glass" style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}>
        {/* Layout Preset */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: "focus", label: isId ? "Fokus" : "Focus" },
              { id: "lyrics", label: isId ? "Lirik" : "Lyrics" },
              { id: "card", label: isId ? "Kartu iPhone" : "iPhone Card" },
            ] as { id: VideoLayoutPreset; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLayout(item.id)}
              className="px-3.5 min-h-[34px] rounded-full border text-xs font-semibold shrink-0 cursor-pointer"
              style={{
                borderColor: layout === item.id ? "var(--accent)" : "var(--border)",
                backgroundColor: layout === item.id ? "var(--accent)" : "var(--bg)",
                color: layout === item.id ? "var(--accent-ink)" : "var(--text-primary)",
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Ratio + Duration */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {(["9:16", "4:5", "1:1"] as ShareRatio[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRatio(r)}
                className="px-3 min-h-[32px] rounded-full border text-xs font-semibold cursor-pointer"
                style={{
                  borderColor: ratio === r ? "var(--accent)" : "var(--border)",
                  backgroundColor: ratio === r ? "var(--surface-raised)" : "var(--bg)",
                  color: "var(--text-primary)",
                }}
              >
                {r}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            {[
              { sec: 15, label: "15s Story" },
              { sec: 30, label: "30s Reels" },
            ].map(({ sec, label }) => (
              <button
                key={sec}
                type="button"
                onClick={() => setClipDuration(sec)}
                className="px-3 min-h-[32px] rounded-full border text-xs font-semibold cursor-pointer"
                style={{
                  borderColor: clipDuration === sec ? "var(--accent)" : "var(--border)",
                  backgroundColor: clipDuration === sec ? "var(--surface-raised)" : "var(--bg)",
                  color: "var(--text-primary)",
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Start Time (Trim) */}
        <label className="block space-y-1">
          <div className="flex items-center justify-between text-[11px]" style={{ color: "var(--text-secondary)" }}>
            <span>{isId ? "Mulai dari menit" : "Start time"}</span>
            <span className="font-mono font-bold" style={{ color: "var(--text-primary)" }}>
              {FORMAT_DURATION(startTime)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={maxStart}
            value={startTime}
            onChange={(e) => setStartTime(Number(e.target.value))}
            className="w-full melodra-range"
          />
        </label>

        {/* Background Style (Kecil, Polos, Buram, Gradasi) */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: "small", label: isId ? "Kecil" : "Small" },
              { id: "solid", label: isId ? "Polos" : "Solid" },
              { id: "blur", label: isId ? "Buram" : "Blur" },
              { id: "gradient", label: isId ? "Gradasi" : "Gradient" },
            ] as { id: VideoBgStyle; label: string }[]
          ).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBgStyle(b.id)}
              className="px-3 min-h-[32px] rounded-full border text-xs font-medium shrink-0 cursor-pointer"
              style={{
                borderColor: bgStyle === b.id ? "var(--accent)" : "var(--border)",
                backgroundColor: bgStyle === b.id ? "var(--surface-raised)" : "var(--bg)",
                color: "var(--text-primary)",
              }}
            >
              {b.label}
            </button>
          ))}
        </div>

        {/* 10 Google Fonts */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {FONT_OPTIONS.map((f) => (
            <button
              key={f.name}
              type="button"
              onClick={() => setFontName(f.name)}
              className="px-3 min-h-[32px] rounded-full border text-xs shrink-0 cursor-pointer"
              style={{
                fontFamily: f.family,
                borderColor: fontName === f.name ? "var(--accent)" : "var(--border)",
                backgroundColor: fontName === f.name ? "var(--surface-raised)" : "var(--bg)",
                color: "var(--text-primary)",
              }}
            >
              {f.name}
            </button>
          ))}
        </div>

        {/* 4 Font Weights */}
        <div className="grid grid-cols-4 gap-1.5">
          {WEIGHT_OPTIONS.map((wt) => (
            <button
              key={wt.value}
              type="button"
              onClick={() => setFontWeight(wt.value)}
              className="min-h-[32px] rounded-xl border text-[11px] cursor-pointer"
              style={{
                fontWeight: wt.value,
                borderColor: fontWeight === wt.value ? "var(--accent)" : "var(--border)",
                backgroundColor: fontWeight === wt.value ? "var(--surface-raised)" : "var(--bg)",
                color: "var(--text-primary)",
              }}
            >
              {isId ? wt.labelId : wt.labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* Audio Readiness Status Badge */}
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border ${
            activeEngine === "iframe"
              ? "bg-amber-50 text-amber-800 border-amber-200"
              : "bg-emerald-50 text-emerald-800 border-emerald-200"
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              activeEngine === "iframe" ? "bg-amber-500" : "bg-emerald-500"
            }`}
          />
          {activeEngine === "iframe"
            ? isId
              ? "Mode Tanpa Suara (YouTube Fallback)"
              : "Silent Mode (YouTube Fallback)"
            : isId
              ? "Audio Siap Direkam"
              : "Audio Ready to Record"}
        </span>
      </div>

      {/* Honest note when playing via YouTube IFrame fallback */}
      {activeEngine === "iframe" && (
        <p
          className="text-[11px] leading-relaxed px-3.5 py-2.5 rounded-xl border"
          style={{
            borderColor: "var(--border)",
            backgroundColor: "var(--surface)",
            color: "var(--text-secondary)",
          }}
        >
          {isId
            ? "Lagu ini sedang memakai YouTube fallback sehingga audio tidak bisa ikut terekam otomatis. Gunakan stream utama atau tambahkan audio di IG/TikTok."
            : "This track is using the YouTube fallback, so browsers cannot record its audio automatically. Use the main stream or add audio in IG/TikTok."}
        </p>
      )}

      {/* Export Progress or Primary Create Button */}
      {exporting ? (
        <div className="space-y-2.5">
          <div className="w-full h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: "var(--surface)" }}>
            <div
              className="h-full rounded-full transition-all duration-150"
              style={{ width: `${progress}%`, backgroundColor: "var(--accent)" }}
            />
          </div>
          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
            <span style={{ color: "var(--text-primary)" }}>
              {isId ? `Membuat video... ${progress}%` : `Rendering video... ${progress}%`}
            </span>
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full border cursor-pointer"
              style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
            >
              <X size={12} /> {isId ? "Batal" : "Cancel"}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void handleExport()}
          className="w-full min-h-[48px] rounded-2xl text-sm font-bold cursor-pointer shadow-lg"
          style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
        >
          {isId ? "Buat Video" : "Create Video"}
        </button>
      )}
    </div>
  );
};
