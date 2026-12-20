import { LyricLine, ShareRatio, Track } from "../types/music";

export type VideoLayoutPreset = "focus" | "lyrics" | "card";
export type VideoBgStyle = "small" | "solid" | "blur" | "gradient";
export type VideoFontWeight = 400 | 500 | 700 | 900;

export interface LyricsVideoOptions {
  track: Track;
  lines: LyricLine[];
  layout: VideoLayoutPreset;
  bgStyle: VideoBgStyle;
  ratio: ShareRatio;
  fontFamily: string;
  fontWeight: VideoFontWeight;
  startTime: number;
  clipDuration: number;
  primaryColor: string;
  secondaryColor: string;
  showWatermark: boolean;
}

export interface ExportedLyricsVideo {
  blob: Blob;
  url: string;
  mimeType: string;
  ext: "mp4" | "webm";
  hasAudio: boolean;
}

export function getVideoDimensions(ratio: ShareRatio, preview = false): { w: number; h: number } {
  const scale = preview ? 0.45 : 1;
  if (ratio === "1:1") return { w: Math.round(720 * scale), h: Math.round(720 * scale) };
  if (ratio === "4:5") return { w: Math.round(720 * scale), h: Math.round(900 * scale) };
  return { w: Math.round(720 * scale), h: Math.round(1280 * scale) };
}

export function loadCoverImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = (text || "").split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let line = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = `${line} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      line = test;
    } else {
      lines.push(line);
      line = words[i];
    }
  }
  lines.push(line);
  return lines.slice(0, 4);
}

function findActiveLineIndex(lines: LyricLine[], absTime: number): number {
  if (lines.length === 0) return -1;
  let idx = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time <= absTime + 0.15) idx = i;
    else break;
  }
  return idx;
}

export function createBlurredCoverCache(
  coverImg: HTMLImageElement | null,
  w: number,
  h: number
): HTMLCanvasElement | null {
  if (!coverImg) return null;
  try {
    const off = document.createElement("canvas");
    off.width = Math.max(64, Math.round(w * 0.5));
    off.height = Math.max(64, Math.round(h * 0.5));
    const octx = off.getContext("2d");
    if (!octx) return null;
    octx.filter = "blur(24px) saturate(1.4)";
    octx.drawImage(coverImg, -off.width * 0.14, -off.height * 0.14, off.width * 1.28, off.height * 1.28);
    return off;
  } catch {
    return null;
  }
}

export function drawLyricsVideoFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: LyricsVideoOptions,
  elapsedSec: number,
  coverImg: HTMLImageElement | null,
  blurredCoverCache?: HTMLCanvasElement | null
): void {
  const absTime = opts.startTime + elapsedSec;
  const activeIdx = findActiveLineIndex(opts.lines, absTime);
  const activeLine = activeIdx >= 0 ? opts.lines[activeIdx] : null;
  const nextLine = activeIdx >= 0 && activeIdx + 1 < opts.lines.length ? opts.lines[activeIdx + 1] : null;
  const lineDur = Math.max(1.2, nextLine ? nextLine.time - (activeLine?.time || 0) : 4);
  const lineProgress = activeLine
    ? Math.max(0, Math.min(1, (absTime - activeLine.time) / lineDur))
    : 0;

  ctx.clearRect(0, 0, w, h);

  // 1) Background Layer (4 styles: Kecil, Polos, Buram, Gradasi)
  if (opts.bgStyle === "solid") {
    ctx.fillStyle = "#111215";
    ctx.fillRect(0, 0, w, h);
    const subtle = ctx.createRadialGradient(w / 2, h * 0.35, 20, w / 2, h * 0.35, Math.max(w, h) * 0.7);
    subtle.addColorStop(0, `${opts.primaryColor}40`);
    subtle.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = subtle;
    ctx.fillRect(0, 0, w, h);
  } else if (opts.bgStyle === "gradient") {
    const shift = Math.sin(elapsedSec * 0.5) * 0.18;
    const g = ctx.createLinearGradient(0, h * shift, w, h * (1 - shift));
    g.addColorStop(0, opts.primaryColor || "#2C3A47");
    g.addColorStop(0.55, opts.secondaryColor || "#12171D");
    g.addColorStop(1, "#0B0C10");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (opts.bgStyle === "blur") {
    ctx.fillStyle = "#0B0C10";
    ctx.fillRect(0, 0, w, h);
    if (blurredCoverCache) {
      // Draw pre-blurred offscreen canvas (10x faster than per-frame Gaussian blur!)
      ctx.drawImage(blurredCoverCache, 0, 0, w, h);
    } else if (coverImg) {
      ctx.save();
      ctx.filter = "blur(28px) saturate(1.4)";
      ctx.drawImage(coverImg, -w * 0.12, -h * 0.12, w * 1.24, h * 1.24);
      ctx.restore();
    }
    ctx.fillStyle = "rgba(0,0,0,0.42)";
    ctx.fillRect(0, 0, w, h);
  } else {
    // Kecil (framed mini cover on soft dark backdrop)
    ctx.fillStyle = "#16171C";
    ctx.fillRect(0, 0, w, h);
    if (coverImg) {
      const box = Math.min(w, h) * 0.26;
      ctx.save();
      roundRectPath(ctx, (w - box) / 2, h * 0.12, box, box, box * 0.14);
      ctx.clip();
      ctx.drawImage(coverImg, (w - box) / 2, h * 0.12, box, box);
      ctx.restore();
    }
  }

  const padX = w * 0.09;
  const maxTextW = w - padX * 2;
  const fontBase = Math.round(w * 0.068);
  const weight = opts.fontWeight;

  // 2) Layout Presets (Fokus, Lirik, Kartu Pemutar iPhone)
  if (opts.layout === "card") {
    const cardW = w * 0.84;
    const cardH = Math.min(h * 0.56, cardW * 1.18);
    const cx = (w - cardW) / 2;
    const cy = (h - cardH) / 2;

    ctx.save();
    roundRectPath(ctx, cx, cy, cardW, cardH, cardW * 0.08);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = Math.max(1.5, w * 0.003);
    ctx.stroke();
    ctx.restore();

    const innerPad = cardW * 0.08;
    const artSize = Math.min(cardW * 0.42, cardH * 0.34);
    if (coverImg) {
      ctx.save();
      roundRectPath(ctx, cx + innerPad, cy + innerPad, artSize, artSize, artSize * 0.12);
      ctx.clip();
      ctx.drawImage(coverImg, cx + innerPad, cy + innerPad, artSize, artSize);
      ctx.restore();
    }

    const metaX = cx + innerPad + artSize + innerPad * 0.55;
    const metaW = cardW - innerPad * 2.55 - artSize;
    ctx.textAlign = "left";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 ${Math.round(w * 0.036)}px ${opts.fontFamily}`;
    const safeTitle = wrapText(ctx, opts.track.title, metaW)[0] || opts.track.title;
    ctx.fillText(safeTitle, metaX, cy + innerPad + artSize * 0.42);
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.font = `500 ${Math.round(w * 0.026)}px ${opts.fontFamily}`;
    const safeArtist = wrapText(ctx, opts.track.artist, metaW)[0] || opts.track.artist;
    ctx.fillText(safeArtist, metaX, cy + innerPad + artSize * 0.68);

    // Active lyric inside card
    const lyricY = cy + innerPad + artSize + cardH * 0.14;
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `${weight} ${Math.round(w * 0.044)}px ${opts.fontFamily}`;
    const wrapped = wrapText(ctx, activeLine?.text || opts.track.title, cardW - innerPad * 2);
    wrapped.forEach((ln, idx) => {
      ctx.fillText(ln, cx + innerPad, lyricY + idx * w * 0.056);
    });

    // Live iOS progress bar
    const barY = cy + cardH - innerPad * 0.9;
    const barW = cardW - innerPad * 2;
    const barH = Math.max(4, w * 0.008);
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    roundRectPath(ctx, cx + innerPad, barY, barW, barH, barH / 2);
    ctx.fill();
    const prog = Math.max(0.04, Math.min(1, elapsedSec / Math.max(1, opts.clipDuration)));
    ctx.fillStyle = "#FFFFFF";
    roundRectPath(ctx, cx + innerPad, barY, barW * prog, barH, barH / 2);
    ctx.fill();
  } else if (opts.layout === "lyrics") {
    // Header meta
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.font = `700 ${Math.round(w * 0.032)}px ${opts.fontFamily}`;
    ctx.fillText(opts.track.title, w / 2, h * 0.13);
    ctx.fillStyle = "rgba(255,255,255,0.58)";
    ctx.font = `500 ${Math.round(w * 0.024)}px ${opts.fontFamily}`;
    ctx.fillText(opts.track.artist, w / 2, h * 0.165);

    const startIdx = Math.max(0, activeIdx - 2);
    const endIdx = Math.min(opts.lines.length - 1, activeIdx + 3);
    const centerY = h * 0.5;
    const stepY = h * 0.095;

    ctx.textAlign = "left";
    for (let i = startIdx; i <= endIdx; i++) {
      const dist = i - activeIdx;
      const y = centerY + dist * stepY;
      const isCur = i === activeIdx;
      const size = isCur ? Math.round(w * 0.056) : Math.round(w * 0.042);
      ctx.font = `${isCur ? weight : 500} ${size}px ${opts.fontFamily}`;
      ctx.fillStyle = isCur
        ? "#FFFFFF"
        : dist === 1 || dist === -1
          ? "rgba(255,255,255,0.48)"
          : "rgba(255,255,255,0.24)";
      const text = wrapText(ctx, opts.lines[i]?.text || "", maxTextW)[0] || "";
      ctx.fillText(text, padX, y);
    }
  } else {
    // Fokus (Large centered lyric with progressive wipe fill)
    if (opts.bgStyle !== "small" && coverImg) {
      const art = Math.min(w, h) * 0.14;
      ctx.save();
      roundRectPath(ctx, (w - art) / 2, h * 0.15, art, art, art * 0.18);
      ctx.clip();
      ctx.drawImage(coverImg, (w - art) / 2, h * 0.15, art, art);
      ctx.restore();
    }

    const txt = activeLine?.text || opts.track.title;
    ctx.textAlign = "center";
    ctx.font = `${weight} ${fontBase}px ${opts.fontFamily}`;
    const wrapped = wrapText(ctx, txt, maxTextW);
    const lh = fontBase * 1.24;
    const topY = h * 0.5 - ((wrapped.length - 1) * lh) / 2;

    wrapped.forEach((ln, idx) => {
      const y = topY + idx * lh;
      const lw = ctx.measureText(ln).width;
      const lx = w / 2 - lw / 2;
      // Dim base
      ctx.fillStyle = "rgba(255,255,255,0.34)";
      ctx.fillText(ln, w / 2, y);
      // Wipe fill progress
      const lineShare = Math.max(0, Math.min(1, lineProgress * wrapped.length - idx));
      if (lineShare > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(lx, y - fontBase, lw * lineShare, fontBase * 1.45);
        ctx.clip();
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(ln, w / 2, y);
        ctx.restore();
      }
    });

    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.font = `600 ${Math.round(w * 0.029)}px ${opts.fontFamily}`;
    ctx.fillText(`${opts.track.title} · ${opts.track.artist}`, w / 2, h * 0.8);
  }

  if (opts.showWatermark) {
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.font = `600 ${Math.round(w * 0.022)}px 'DM Sans', sans-serif`;
    ctx.fillText("Melodra", w / 2, h * 0.93);
  }
}

export function pickSupportedVideoMime(): { mimeType: string; ext: "mp4" | "webm" } {
  if (typeof MediaRecorder === "undefined") {
    return { mimeType: "video/webm", ext: "webm" };
  }
  const candidates: Array<{ mimeType: string; ext: "mp4" | "webm" }> = [
    { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
    { mimeType: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mimeType: "video/webm;codecs=vp8,opus", ext: "webm" },
    { mimeType: "video/mp4", ext: "mp4" },
    { mimeType: "video/webm", ext: "webm" },
  ];
  return (
    candidates.find((c) => MediaRecorder.isTypeSupported(c.mimeType)) || {
      mimeType: "video/webm",
      ext: "webm",
    }
  );
}

function waitForAudioReady(el: HTMLAudioElement, targetTime: number, timeoutMs = 1800): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      el.removeEventListener("canplay", onReady);
      el.removeEventListener("playing", onReady);
      el.removeEventListener("error", finish);
      resolve();
    };
    const onReady = () => finish();
    const timer = window.setTimeout(finish, timeoutMs);

    el.addEventListener("canplay", onReady, { once: true });
    el.addEventListener("playing", onReady, { once: true });
    el.addEventListener("error", finish, { once: true });

    try {
      if (targetTime > 0 && Number.isFinite(targetTime)) {
        el.currentTime = targetTime;
      }
    } catch {
      // ignore if metadata not loaded yet
    }
    if (el.readyState >= 3) {
      finish();
    }
  });
}

export async function exportLyricsVideo(
  opts: LyricsVideoOptions,
  audioEl: HTMLAudioElement | null,
  onProgress: (pct: number) => void,
  signal: AbortSignal,
  fallbackStreamUrl?: string
): Promise<ExportedLyricsVideo> {
  const { w, h } = getVideoDimensions(opts.ratio, false);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context tidak tersedia.");

  const coverImg = await loadCoverImageSafe(opts.track.cover);
  const blurredCoverCache =
    opts.bgStyle === "blur" ? createBlurredCoverCache(coverImg, w, h) : null;
  const picked = pickSupportedVideoMime();

  const canvasStream = canvas.captureStream(30);
  const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
  let hasAudio = false;

  // Pause main player so audio doesn't echo twice during standalone export recording
  const mainWasPlaying = Boolean(audioEl && !audioEl.paused);
  if (audioEl && mainWasPlaying) {
    try {
      audioEl.pause();
    } catch {
      // ignore
    }
  }

  let exportAudio: HTMLAudioElement | null = null;
  let exportBlobUrl: string | null = null;
  let exportCtx: AudioContext | null = null;
  let audioTracks: MediaStreamTrack[] = [];

  const sourceUrl = fallbackStreamUrl || audioEl?.currentSrc || audioEl?.src || "";
  if (sourceUrl && !signal.aborted) {
    // Fast 2.5s timeout on CORS Blob fetch so exporting never hangs at 0% on large/slow streams
    if (!sourceUrl.startsWith("blob:") && !sourceUrl.startsWith("data:")) {
      const fetchCtrl = new AbortController();
      const fetchTimer = window.setTimeout(() => fetchCtrl.abort(), 2500);
      try {
        const res = await fetch(sourceUrl, { mode: "cors", signal: fetchCtrl.signal });
        if (res.ok) {
          const contentLen = Number(res.headers.get("content-length") || 0);
          // Only buffer full Blob when reasonably small (< 12 MB)
          if (contentLen === 0 || contentLen < 12 * 1024 * 1024) {
            const audioBlob = await res.blob();
            if (audioBlob && audioBlob.size > 0) {
              exportBlobUrl = URL.createObjectURL(audioBlob);
            }
          }
        }
      } catch {
        // Timeout or CORS block; immediately fall through to standalone streaming <audio>
        exportBlobUrl = null;
      } finally {
        window.clearTimeout(fetchTimer);
      }
    }

    const standaloneUrl = exportBlobUrl || sourceUrl;
    exportAudio = new Audio();
    exportAudio.preload = "auto";
    // CRITICAL: set crossOrigin BEFORE assigning src so Chromium/Safari allow untainted capture
    if (!standaloneUrl.startsWith("blob:") && !standaloneUrl.startsWith("data:")) {
      exportAudio.crossOrigin = "anonymous";
    }
    exportAudio.src = standaloneUrl;
    exportAudio.load();

    // Standalone AudioContext + MediaStreamDestination
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      try {
        exportCtx = new AudioCtx();
        if (exportCtx.state === "suspended") {
          await exportCtx.resume();
        }
        const sourceNode = exportCtx.createMediaElementSource(exportAudio);
        const dest = exportCtx.createMediaStreamDestination();
        sourceNode.connect(dest);
        sourceNode.connect(exportCtx.destination);
        audioTracks = dest.stream.getAudioTracks();
      } catch {
        audioTracks = [];
      }
    }

    // Fallback: HTMLMediaElement.captureStream() on Chrome/Edge/Android if Web Audio dest has 0 tracks
    if (audioTracks.length === 0) {
      try {
        const cap = (exportAudio as HTMLAudioElement & { captureStream?: () => MediaStream })
          .captureStream;
        if (typeof cap === "function") {
          const capStream = cap.call(exportAudio);
          audioTracks = capStream.getAudioTracks();
        }
      } catch {
        audioTracks = [];
      }
    }

    console.log("[VideoExport] Audio tracks:", audioTracks.length, audioTracks[0]?.readyState);

    if (audioTracks.length > 0) {
      audioTracks.forEach((tr) => combinedTracks.push(tr));
      hasAudio = true;
    }
  }

  const combinedStream = new MediaStream(combinedTracks);
  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(combinedStream, { mimeType: picked.mimeType });
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  // Ensure audio is seeked & ready (max 1.8s wait) before recorder.start()
  if (exportAudio && !signal.aborted) {
    await waitForAudioReady(exportAudio, Math.max(0, opts.startTime), 1800);
    try {
      exportAudio.currentTime = Math.max(0, opts.startTime);
      void exportAudio.play().catch(() => {});
    } catch {
      // ignore autoplay block if any
    }
  }

  return new Promise<ExportedLyricsVideo>((resolve, reject) => {
    const startMs = performance.now();
    const totalMs = Math.max(3000, opts.clipDuration * 1000);
    let raf = 0;
    let finished = false;

    const cleanup = () => {
      window.cancelAnimationFrame(raf);
      canvasStream.getVideoTracks().forEach((t) => t.stop());
      if (exportAudio) {
        try {
          exportAudio.pause();
          exportAudio.src = "";
        } catch {
          // ignore
        }
      }
      if (exportCtx) {
        try {
          void exportCtx.close();
        } catch {
          // ignore
        }
      }
      if (exportBlobUrl) {
        try {
          URL.revokeObjectURL(exportBlobUrl);
        } catch {
          // ignore
        }
      }
    };

    recorder.onerror = () => {
      if (finished) return;
      finished = true;
      cleanup();
      reject(new Error("Gagal merekam video."));
    };

    recorder.onstop = () => {
      if (finished) return;
      finished = true;
      cleanup();
      if (signal.aborted) {
        reject(new Error("Dibatalkan"));
        return;
      }
      const blob = new Blob(chunks, { type: picked.mimeType });
      resolve({
        blob,
        url: URL.createObjectURL(blob),
        mimeType: picked.mimeType,
        ext: picked.ext,
        hasAudio,
      });
    };

    signal.addEventListener(
      "abort",
      () => {
        if (recorder.state !== "inactive") recorder.stop();
      },
      { once: true }
    );

    // Render first frame & kick progress immediately so UI never looks stuck at 0%
    console.log(
      `[Export] Video: ${canvasStream.getVideoTracks().length}, Audio: ${audioTracks.length}, Mime: ${picked.mimeType}`
    );
    drawLyricsVideoFrame(ctx, w, h, opts, 0, coverImg, blurredCoverCache);
    onProgress(1);
    recorder.start(250);

    const drawLoop = (now: number) => {
      if (signal.aborted) return;
      const elapsedMs = Math.min(totalMs, now - startMs);
      drawLyricsVideoFrame(ctx, w, h, opts, elapsedMs / 1000, coverImg, blurredCoverCache);
      onProgress(Math.round((elapsedMs / totalMs) * 100));
      if (elapsedMs < totalMs) {
        raf = window.requestAnimationFrame(drawLoop);
      } else {
        onProgress(100);
        if (recorder.state !== "inactive") recorder.stop();
      }
    };

    raf = window.requestAnimationFrame(drawLoop);
  });
}
