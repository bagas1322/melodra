import React, { useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, Download, Loader2, Shuffle, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { SHARE_RATIOS } from "../data/constants";
import { removeImageBackground } from "../services/api";
import { useMelodra } from "../store/useMelodraStore";
import { ShareRatio, Track } from "../types/music";
import { EmptyState } from "../components/common/StateViews";

interface CardTransform {
  track: Track;
  x: number;
  y: number;
  scale: number;
  rotateZ: number;
  rotateY: number;
  rotateX: number;
  lift: number;
}

type EditorTab = "bg" | "card" | "style";
type CardStyle = "dark" | "light" | "glass";

const BG_SWATCHES = ["#111110", "#1C242B", "#2B1E1A", "#1D2A24", "#241930", "#EDE7DC"];

function loadImg(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
): void {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

async function downscaleImageForCutout(dataUrl: string, maxSide = 720): Promise<string> {
  const img = await loadImg(dataUrl);
  if (!img) return dataUrl;
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return dataUrl;
  const longest = Math.max(iw, ih);
  const scale = longest > maxSide ? maxSide / longest : 1;
  const tw = Math.max(1, Math.round(iw * scale));
  const th = Math.max(1, Math.round(ih * scale));
  const canvas = document.createElement("canvas");
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, tw, th);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export const PosterMakerPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentTrack, queue, history, likes, settings, showToast } = useMelodra();
  const isId = settings.language === "id";

  const pool = useMemo(() => {
    const map = new Map<string, Track>();
    if (currentTrack) map.set(currentTrack.id, currentTrack);
    queue.forEach((t) => map.set(t.id, t));
    likes.forEach((t) => map.set(t.id, t));
    history.forEach((h) => map.set(h.track.id, h.track));
    return Array.from(map.values()).slice(0, 24);
  }, [currentTrack, queue, likes, history]);

  const [step, setStep] = useState<"pick" | "edit">(pool.length > 0 ? "pick" : "pick");
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    currentTrack ? [currentTrack.id] : pool.slice(0, 1).map((t) => t.id)
  );
  const [cards, setCards] = useState<CardTransform[]>([]);
  const [activeCardIdx, setActiveCardIdx] = useState(0);
  const [ratio, setRatio] = useState<ShareRatio>("9:16");
  const [tab, setTab] = useState<EditorTab>("bg");
  const [cardStyle, setCardStyle] = useState<CardStyle>("dark");
  const [bgColor, setBgColor] = useState("#111110");
  const [bgPhoto, setBgPhoto] = useState("");
  const [fgPhoto, setFgPhoto] = useState("");
  const [cutoutSource, setCutoutSource] = useState("");
  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const [cutoutProgress, setCutoutProgress] = useState(0);
  const [cutoutError, setCutoutError] = useState<string | null>(null);
  const cutoutAbortRef = useRef<AbortController | null>(null);
  const cutoutTimerRef = useRef<number | null>(null);
  const [cardDepth, setCardDepth] = useState<"front" | "behind">("front");
  const [bgDim, setBgDim] = useState(35);
  const [bgBlur, setBgBlur] = useState(4);
  const [cardGlow, setCardGlow] = useState(24);
  const [showWatermark, setShowWatermark] = useState(true);
  const [exporting, setExporting] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const buildCards = (ids: string[]): CardTransform[] =>
    ids
      .map((id) => pool.find((t) => t.id === id))
      .filter(Boolean)
      .slice(0, 5)
      .map((track, idx, arr) => ({
        track: track!,
        x: idx % 2 === 0 ? -10 : 12,
        y: -80 + idx * (arr.length > 1 ? 150 / Math.max(1, arr.length - 1) : 0),
        scale: 1,
        rotateZ: idx % 2 === 0 ? -4 : 4,
        rotateY: idx % 2 === 0 ? 8 : -8,
        rotateX: 2,
        lift: 18,
      }));

  const enterEditor = () => {
    if (selectedIds.length === 0) {
      showToast(isId ? "Pilih minimal 1 lagu" : "Pick at least 1 track");
      return;
    }
    setCards(buildCards(selectedIds));
    setActiveCardIdx(0);
    setStep("edit");
  };

  const toggleTrack = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 5) {
        showToast(isId ? "Maksimal 5 lagu" : "Maximum 5 tracks");
        return prev;
      }
      return [...prev, id];
    });
  };

  const randomizeLayout = () => {
    setCards((prev) =>
      prev.map((c, idx) => ({
        ...c,
        x: Math.round((Math.random() - 0.5) * 80),
        y: Math.round(-120 + idx * (220 / Math.max(1, prev.length - 1)) + (Math.random() - 0.5) * 35),
        rotateZ: Math.round((Math.random() - 0.5) * 20),
        rotateY: Math.round((Math.random() - 0.5) * 24),
        rotateX: Math.round((Math.random() - 0.5) * 14),
        scale: Number((0.88 + Math.random() * 0.22).toFixed(2)),
        lift: Math.round(10 + Math.random() * 24),
      }))
    );
  };

  const updateActiveCard = (patch: Partial<CardTransform>) => {
    setCards((prev) => prev.map((c, i) => (i === activeCardIdx ? { ...c, ...patch } : c)));
  };

  const activeCard = cards[activeCardIdx];

  const stopCutoutProgress = () => {
    if (cutoutTimerRef.current !== null) {
      window.clearInterval(cutoutTimerRef.current);
      cutoutTimerRef.current = null;
    }
  };

  const cancelAutoCutout = () => {
    cutoutAbortRef.current?.abort();
    cutoutAbortRef.current = null;
    stopCutoutProgress();
    setIsRemovingBg(false);
    setCutoutProgress(0);
    setCutoutError(isId ? "Dibatalkan. Kamu bisa upload PNG manual." : "Cancelled. You can upload a PNG manually.");
  };

  const runAutoCutout = async (sourcePhoto: string) => {
    if (!sourcePhoto || isRemovingBg) return;
    if (fgPhoto && cutoutSource === sourcePhoto) return;

    cutoutAbortRef.current?.abort();
    const controller = new AbortController();
    cutoutAbortRef.current = controller;

    setIsRemovingBg(true);
    setCutoutError(null);
    setCutoutProgress(12);
    stopCutoutProgress();
    cutoutTimerRef.current = window.setInterval(() => {
      setCutoutProgress((p) => (p >= 92 ? 92 : p + (p < 55 ? 8 : 3)));
    }, 380);

    try {
      const optimized = await downscaleImageForCutout(sourcePhoto, 720);
      if (controller.signal.aborted) return;
      setCutoutProgress((p) => Math.max(p, 28));
      const cutout = await removeImageBackground(optimized, controller.signal, 20000);
      if (controller.signal.aborted) return;
      setCutoutProgress(100);
      setFgPhoto(cutout);
      setCutoutSource(sourcePhoto);
      showToast(isId ? "Subjek foto berhasil dipisahkan" : "Subject separated automatically");
    } catch (err) {
      if (controller.signal.aborted) return;
      const msg = err instanceof Error ? err.message : String(err);
      setCutoutError(msg);
      showToast(
        isId
          ? "Pemisahan otomatis gagal/lambat. Bisa upload PNG manual."
          : "Auto cutout failed or timed out. Upload a PNG manually."
      );
    } finally {
      stopCutoutProgress();
      if (cutoutAbortRef.current === controller) {
        cutoutAbortRef.current = null;
        setIsRemovingBg(false);
        setCutoutProgress(0);
      }
    }
  };

  const handleDepthChange = (nextDepth: "front" | "behind") => {
    setCardDepth(nextDepth);
    if (nextDepth === "behind" && bgPhoto && cutoutSource !== bgPhoto) {
      void runAutoCutout(bgPhoto);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const spec = SHARE_RATIOS.find((r) => r.id === ratio) || SHARE_RATIOS[2];
      const canvas = document.createElement("canvas");
      canvas.width = spec.width;
      canvas.height = spec.height;
      const ctx = canvas.getContext("2d")!;

      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, spec.width, spec.height);

      if (bgPhoto) {
        const bgImg = await loadImg(bgPhoto);
        if (bgImg) {
          ctx.save();
          if (bgBlur > 0) ctx.filter = `blur(${bgBlur * 2}px)`;
          drawImageCover(ctx, bgImg, -40, -40, spec.width + 80, spec.height + 80);
          ctx.restore();
        }
      }

      if (bgDim > 0) {
        ctx.fillStyle = `rgba(0,0,0,${bgDim / 100})`;
        ctx.fillRect(0, 0, spec.width, spec.height);
      }

      // Draw foreground PNG strictly behind cards in "front" mode, or in front of cards in "behind" mode.
      const drawForegroundSubject = async () => {
        if (!fgPhoto) return;
        const fgImg = await loadImg(fgPhoto);
        if (!fgImg) return;
        drawImageCover(ctx, fgImg, 0, 0, spec.width, spec.height);
      };

      if (cardDepth === "front") {
        await drawForegroundSubject();
      }

      const scaleFactor = spec.width / 320;
      for (const card of cards) {
        const img = await loadImg(card.track.cover);
        ctx.save();
        ctx.translate(spec.width / 2 + card.x * scaleFactor, spec.height / 2 + card.y * scaleFactor);
        ctx.rotate((card.rotateZ * Math.PI) / 180);
        const w = 230 * scaleFactor * card.scale;
        const h = 74 * scaleFactor * card.scale;

        ctx.shadowColor = `rgba(0,0,0,${Math.min(0.65, cardGlow / 60)})`;
        ctx.shadowBlur = card.lift * scaleFactor;
        ctx.shadowOffsetY = (card.lift / 3) * scaleFactor;

        ctx.fillStyle =
          cardStyle === "light"
            ? "#F6F4EF"
            : cardStyle === "glass"
              ? "rgba(255,255,255,0.18)"
              : "#1A1A18";
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, 14 * scaleFactor);
        ctx.fill();

        ctx.shadowColor = "transparent";
        if (img) {
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(-w / 2 + 10 * scaleFactor, -h / 2 + 10 * scaleFactor, h - 20 * scaleFactor, h - 20 * scaleFactor, 8 * scaleFactor);
          ctx.clip();
          ctx.drawImage(img, -w / 2 + 10 * scaleFactor, -h / 2 + 10 * scaleFactor, h - 20 * scaleFactor, h - 20 * scaleFactor);
          ctx.restore();
        }

        const textX = -w / 2 + h + 4 * scaleFactor;
        ctx.fillStyle = cardStyle === "light" ? "#181816" : "#F2EFE9";
        ctx.font = `700 ${Math.round(13 * scaleFactor * card.scale)}px "DM Sans", sans-serif`;
        ctx.fillText(card.track.title.slice(0, 22), textX, -4 * scaleFactor);
        ctx.fillStyle = cardStyle === "light" ? "#5E5C56" : "rgba(242,239,233,0.72)";
        ctx.font = `500 ${Math.round(11 * scaleFactor * card.scale)}px "DM Sans", sans-serif`;
        ctx.fillText(card.track.artist.slice(0, 26), textX, 16 * scaleFactor);
        ctx.restore();
      }

      if (cardDepth === "behind") {
        await drawForegroundSubject();
      }

      if (showWatermark) {
        ctx.fillStyle = "rgba(242,239,233,0.78)";
        ctx.font = `700 ${Math.round(spec.width * 0.028)}px "DM Sans", sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText("MELODRA", spec.width / 2, spec.height - 64);
      }

      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `melodra-poster-${ratio.replace(":", "x")}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast(isId ? "Poster PNG tersimpan" : "Poster PNG saved");
    } finally {
      setExporting(false);
    }
  };

  if (pool.length === 0) {
    return (
      <div className="min-h-dvh max-w-2xl mx-auto px-4 py-8">
        <EmptyState
          title={isId ? "Belum ada lagu tersedia" : "No tracks available"}
          description={isId ? "Putar atau sukai beberapa lagu terlebih dahulu untuk membuat poster." : "Play or like a few tracks first to create a poster."}
          actionLabel={isId ? "Ke Beranda" : "Go Home"}
          onAction={() => navigate("/home")}
        />
      </div>
    );
  }

  const ratioClass =
    ratio === "9:16"
      ? "aspect-[9/16] max-w-[300px]"
      : ratio === "4:5"
        ? "aspect-[4/5] max-w-[320px]"
        : "aspect-square max-w-[320px]";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="min-h-dvh max-w-3xl mx-auto px-4 sm:px-6 pt-4 pb-10 flex flex-col gap-4"
      style={{
        paddingTop: "calc(0.9rem + env(safe-area-inset-top, 0px))",
        paddingBottom: "calc(1.75rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => (step === "edit" ? setStep("pick") : navigate(-1))}
            aria-label="Kembali"
            className="w-10 h-10 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
          >
            <ChevronLeft size={19} />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-xl font-bold truncate" style={{ color: "var(--text-primary)" }}>
              {isId ? "Buat Poster" : "Poster Maker"}
            </h1>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              {step === "pick"
                ? isId
                  ? `Pilih 1–5 lagu (${selectedIds.length}/5)`
                  : `Select 1–5 tracks (${selectedIds.length}/5)`
                : isId
                  ? "Geser kartu bebas atau acak desain"
                  : "Drag cards freely or shuffle layout"}
            </p>
          </div>
        </div>

        {step === "edit" && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={randomizeLayout}
              className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-full border text-xs font-semibold cursor-pointer"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
            >
              <Shuffle size={14} />
              <span>{isId ? "Acak" : "Shuffle"}</span>
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExport()}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-full text-xs font-semibold cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
            >
              <Download size={14} />
              <span>{isId ? "Simpan" : "Save"}</span>
            </button>
          </div>
        )}
      </header>

      {step === "pick" ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds(pool.slice(0, 5).map((t) => t.id))}
              className="px-3.5 min-h-[36px] rounded-full border text-xs font-semibold cursor-pointer"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
            >
              {isId ? "Pilih 5 pertama" : "Pick first 5"}
            </button>
            <button
              type="button"
              onClick={enterEditor}
              className="px-5 min-h-[40px] rounded-full text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
            >
              {isId ? "Lanjut ke Editor" : "Open Editor"}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {pool.map((track) => {
              const selected = selectedIds.includes(track.id);
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => toggleTrack(track.id)}
                  className="flex items-center gap-3 p-2.5 rounded-xl border text-left cursor-pointer"
                  style={{
                    borderColor: selected ? "var(--accent)" : "var(--border)",
                    backgroundColor: selected ? "var(--surface-raised)" : "var(--surface)",
                  }}
                >
                  <img src={track.cover} alt={track.title} className="w-11 h-11 rounded-lg object-cover shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                      {track.title}
                    </p>
                    <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
                      {track.artist}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Ratio switcher */}
          <div className="flex justify-center">
            <div className="inline-flex p-1 rounded-full border" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
              {SHARE_RATIOS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRatio(r.id)}
                  className="px-3 min-h-[32px] rounded-full text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: ratio === r.id ? "var(--text-primary)" : "transparent",
                    color: ratio === r.id ? "var(--bg)" : "var(--text-secondary)",
                  }}
                >
                  {r.id}
                </button>
              ))}
            </div>
          </div>

          {/* 3D Canvas Stage */}
          <div className="flex justify-center">
            <div
              ref={stageRef}
              className={`relative w-full ${ratioClass} rounded-2xl overflow-hidden border flex items-center justify-center`}
              style={{
                backgroundColor: bgColor,
                borderColor: "var(--border)",
                perspective: "900px",
              }}
            >
              {bgPhoto && (
                <img
                  src={bgPhoto}
                  alt="Poster background"
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                  style={{ filter: `blur(${bgBlur}px)` }}
                />
              )}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{ backgroundColor: `rgba(0,0,0,${bgDim / 100})` }}
              />

              {cards.map((card, idx) => {
                const isActive = idx === activeCardIdx;
                return (
                  <motion.div
                    key={card.track.id}
                    drag
                    dragMomentum={false}
                    onPointerDown={() => setActiveCardIdx(idx)}
                    onDragEnd={(_, info) => {
                      updateActiveCard({
                        x: card.x + info.offset.x,
                        y: card.y + info.offset.y,
                      });
                    }}
                    style={{
                      x: card.x,
                      y: card.y,
                      scale: card.scale,
                      rotateZ: card.rotateZ,
                      rotateY: card.rotateY,
                      rotateX: card.rotateX,
                      opacity: 1,
                      // Layer 2 sits at z-10 (behind subject z-20) or z-30 (in front of subject z-20).
                      zIndex: cardDepth === "behind" ? (isActive ? 12 : 10) : isActive ? 32 : 30,
                      boxShadow: `0 ${card.lift / 2}px ${card.lift}px rgba(0,0,0,${Math.min(0.6, cardGlow / 55)})`,
                      backgroundColor:
                        cardStyle === "light"
                          ? "#F6F4EF"
                          : cardStyle === "glass"
                            ? "rgba(255,255,255,0.16)"
                            : "#1A1A18",
                      color: cardStyle === "light" ? "#181816" : "#F2EFE9",
                      backdropFilter: cardStyle === "glass" ? "blur(10px)" : undefined,
                      borderColor: isActive ? "var(--accent)" : "rgba(255,255,255,0.14)",
                    }}
                    className="absolute w-[230px] p-2.5 rounded-xl border flex items-center gap-2.5 cursor-grab active:cursor-grabbing select-none"
                  >
                    <img
                      src={card.track.cover}
                      alt={card.track.title}
                      className="w-12 h-12 rounded-lg object-cover shrink-0 pointer-events-none"
                    />
                    <div className="min-w-0 flex-1 pointer-events-none">
                      <p className="text-xs font-bold truncate">{card.track.title}</p>
                      <p className="text-[11px] opacity-70 truncate">{card.track.artist}</p>
                    </div>
                  </motion.div>
                );
              })}

              {showWatermark && (
                <span className="absolute bottom-3 z-40 text-[10px] font-bold uppercase tracking-widest text-white/75 pointer-events-none">
                  MELODRA
                </span>
              )}

              {/* Layer 3 (z-20): real transparent Subject PNG cutout, never fakes depth via opacity */}
              {fgPhoto && (
                <img
                  src={fgPhoto}
                  alt="Foreground subject"
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                  style={{ zIndex: 20 }}
                />
              )}

              {isRemovingBg && (
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4"
                  style={{ zIndex: 45, backgroundColor: "rgba(0,0,0,0.48)", backdropFilter: "blur(6px)" }}
                >
                  <div
                    className="w-full max-w-[230px] rounded-2xl border p-3.5 space-y-2.5 text-center"
                    style={{
                      backgroundColor: "var(--glass-bg, var(--surface))",
                      borderColor: "var(--border)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <div className="inline-flex items-center justify-center gap-2 text-xs font-semibold">
                      <Loader2 size={14} className="animate-spin" style={{ color: "var(--accent)" }} />
                      <span>
                        {isId
                          ? `Memisahkan subjek... ${cutoutProgress}%`
                          : `Separating subject... ${cutoutProgress}%`}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: "var(--border)" }}>
                      <div
                        className="h-full transition-all duration-300"
                        style={{ width: `${cutoutProgress}%`, backgroundColor: "var(--accent)" }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={cancelAutoCutout}
                      className="px-3 min-h-[30px] rounded-full border text-[11px] font-semibold cursor-pointer"
                      style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
                    >
                      {isId ? "Batal / Upload PNG" : "Cancel / Upload PNG"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Editor Controls Tabs */}
          <div className="rounded-2xl border p-4 space-y-4" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "bg", label: isId ? "Foto / Latar" : "Background" },
                  { id: "card", label: isId ? "Kartu 3D" : "3D Card" },
                  { id: "style", label: isId ? "Gaya" : "Style" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className="min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: tab === t.id ? "var(--accent)" : "var(--bg)",
                    color: tab === t.id ? "var(--accent-ink)" : "var(--text-secondary)",
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === "bg" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex gap-2">
                    {BG_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => {
                        setBgPhoto("");
                        setFgPhoto("");
                        setCutoutSource("");
                        setCutoutError(null);
                        setBgColor(hex);
                      }}
                        className="w-7 h-7 rounded-full border-2 cursor-pointer"
                        style={{ backgroundColor: hex, borderColor: !bgPhoto && bgColor === hex ? "var(--accent)" : "var(--border)" }}
                      />
                    ))}
                  </div>
                  <label className="px-3 min-h-[34px] inline-flex items-center rounded-lg border text-xs font-medium cursor-pointer" style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}>
                    {isId ? "Upload Foto" : "Upload Photo"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === "string") {
                            const dataUrl = reader.result;
                            setBgPhoto(dataUrl);
                            setFgPhoto("");
                            setCutoutSource("");
                            setCutoutError(null);
                            if (cardDepth === "behind") {
                              void runAutoCutout(dataUrl);
                            }
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                </div>

                {/* Depth layering control */}
                <div className="space-y-2 pt-1 border-t" style={{ borderColor: "var(--border)" }}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                      {isId ? "Urutan Layer (Depth)" : "Layer Depth"}
                    </span>
                    <div className="inline-flex p-0.5 rounded-lg border" style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)" }}>
                      {(
                        [
                          { id: "front", label: isId ? "Di Depan" : "Front" },
                          { id: "behind", label: isId ? "Di Belakang" : "Behind" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleDepthChange(opt.id)}
                          className="px-2.5 min-h-[30px] rounded-md text-[11px] font-semibold cursor-pointer"
                          style={{
                            backgroundColor: cardDepth === opt.id ? "var(--accent)" : "transparent",
                            color: cardDepth === opt.id ? "var(--accent-ink)" : "var(--text-secondary)",
                          }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {cardDepth === "behind" && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] inline-flex items-center gap-1.5" style={{ color: "var(--text-secondary)" }}>
                          {isRemovingBg ? (
                            <>
                              <Loader2 size={12} className="animate-spin" style={{ color: "var(--accent)" }} />
                              {isId ? "Memisahkan subjek foto..." : "Separating subject..."}
                            </>
                          ) : fgPhoto ? (
                            <>
                              <Sparkles size={12} style={{ color: "var(--accent)" }} />
                              {isId ? "Subjek otomatis siap" : "Auto cutout ready"}
                            </>
                          ) : (
                            isId ? "Auto cutout subjek" : "Auto subject cutout"
                          )}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {bgPhoto && !isRemovingBg && (
                            <button
                              type="button"
                              onClick={() => {
                                setCutoutSource("");
                                void runAutoCutout(bgPhoto);
                              }}
                              className="px-2.5 min-h-[30px] inline-flex items-center gap-1 rounded-md border text-[11px] font-semibold cursor-pointer"
                              style={{ borderColor: "var(--accent)", color: "var(--accent)" }}
                            >
                              <Sparkles size={11} />
                              <span>{fgPhoto ? (isId ? "Pisah Ulang" : "Re-cut") : isId ? "Pisah Otomatis" : "Auto Cutout"}</span>
                            </button>
                          )}
                          <label className="px-2.5 min-h-[30px] inline-flex items-center rounded-md border text-[11px] font-medium cursor-pointer" style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}>
                            {isId ? "Upload PNG manual" : "Manual PNG"}
                            <input
                              type="file"
                              accept="image/png,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const reader = new FileReader();
                                reader.onload = () => {
                                  if (typeof reader.result === "string") {
                                    setFgPhoto(reader.result);
                                    setCutoutSource(bgPhoto || "manual");
                                    setCutoutError(null);
                                  }
                                };
                                reader.readAsDataURL(file);
                              }}
                            />
                          </label>
                        </div>
                      </div>
                      {cutoutError && (
                        <p className="text-[11px] leading-snug" style={{ color: "var(--accent)" }}>
                          {isId
                            ? `Auto cutout gagal (${cutoutError}). Coba upload PNG manual sebagai cadangan.`
                            : `Auto cutout failed (${cutoutError}). You can upload a manual PNG as backup.`}
                        </p>
                      )}
                      {!bgPhoto && !fgPhoto && (
                        <p className="text-[11px] leading-snug" style={{ color: "var(--text-secondary)" }}>
                          {isId
                            ? "Upload foto dulu untuk memisahkan subjek otomatis di depan kartu."
                            : "Upload a photo first to automatically separate the subject in front of the cards."}
                        </p>
                      )}
                    </div>
                  )}
                </div>
                <label className="block text-xs space-y-1">
                  <span style={{ color: "var(--text-secondary)" }}>Redup ({bgDim}%)</span>
                  <input type="range" min={0} max={80} value={bgDim} onChange={(e) => setBgDim(Number(e.target.value))} className="melodra-range" />
                </label>
                <label className="block text-xs space-y-1">
                  <span style={{ color: "var(--text-secondary)" }}>Buram ({bgBlur}px)</span>
                  <input type="range" min={0} max={24} value={bgBlur} onChange={(e) => setBgBlur(Number(e.target.value))} className="melodra-range" />
                </label>
                <label className="block text-xs space-y-1">
                  <span style={{ color: "var(--text-secondary)" }}>Cahaya / Shadow Kartu ({cardGlow})</span>
                  <input type="range" min={0} max={48} value={cardGlow} onChange={(e) => setCardGlow(Number(e.target.value))} className="melodra-range" />
                </label>
              </div>
            )}

            {tab === "card" && activeCard && (
              <div className="space-y-2.5 text-xs">
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {cards.map((c, idx) => (
                    <button
                      key={c.track.id}
                      type="button"
                      onClick={() => setActiveCardIdx(idx)}
                      className="px-3 min-h-[32px] rounded-full border shrink-0 font-medium cursor-pointer"
                      style={{
                        borderColor: idx === activeCardIdx ? "var(--accent)" : "var(--border)",
                        color: idx === activeCardIdx ? "var(--accent)" : "var(--text-secondary)",
                      }}
                    >
                      {idx + 1}. {c.track.title.slice(0, 12)}
                    </button>
                  ))}
                </div>
                <label className="block space-y-0.5">
                  <span style={{ color: "var(--text-secondary)" }}>Ukuran ({activeCard.scale.toFixed(2)}x)</span>
                  <input type="range" min={0.7} max={1.35} step={0.05} value={activeCard.scale} onChange={(e) => updateActiveCard({ scale: Number(e.target.value) })} className="melodra-range" />
                </label>
                <label className="block space-y-0.5">
                  <span style={{ color: "var(--text-secondary)" }}>Putar Z ({activeCard.rotateZ}°)</span>
                  <input type="range" min={-25} max={25} value={activeCard.rotateZ} onChange={(e) => updateActiveCard({ rotateZ: Number(e.target.value) })} className="melodra-range" />
                </label>
                <label className="block space-y-0.5">
                  <span style={{ color: "var(--text-secondary)" }}>Miring Samping Y ({activeCard.rotateY}°)</span>
                  <input type="range" min={-30} max={30} value={activeCard.rotateY} onChange={(e) => updateActiveCard({ rotateY: Number(e.target.value) })} className="melodra-range" />
                </label>
                <label className="block space-y-0.5">
                  <span style={{ color: "var(--text-secondary)" }}>Miring Depan X ({activeCard.rotateX}°)</span>
                  <input type="range" min={-25} max={25} value={activeCard.rotateX} onChange={(e) => updateActiveCard({ rotateX: Number(e.target.value) })} className="melodra-range" />
                </label>
                <label className="block space-y-0.5">
                  <span style={{ color: "var(--text-secondary)" }}>Angkat / Elevasi ({activeCard.lift})</span>
                  <input type="range" min={0} max={44} value={activeCard.lift} onChange={(e) => updateActiveCard({ lift: Number(e.target.value) })} className="melodra-range" />
                </label>
              </div>
            )}

            {tab === "style" && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "dark", label: "Solid Dark" },
                      { id: "light", label: "Solid Light" },
                      { id: "glass", label: "Frosted" },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setCardStyle(st.id)}
                      className="min-h-[42px] rounded-xl border text-xs font-semibold cursor-pointer"
                      style={{
                        borderColor: cardStyle === st.id ? "var(--accent)" : "var(--border)",
                        backgroundColor: cardStyle === st.id ? "var(--surface-raised)" : "var(--bg)",
                        color: "var(--text-primary)",
                      }}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
                <label className="flex items-center justify-between text-xs pt-1 cursor-pointer">
                  <span style={{ color: "var(--text-primary)" }}>Watermark Melodra</span>
                  <input type="checkbox" checked={showWatermark} onChange={(e) => setShowWatermark(e.target.checked)} />
                </label>
              </div>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
};
