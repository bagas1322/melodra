import { CARD_THEMES, CardThemeDef, SHARE_RATIOS } from "../data/constants";
import { CardThemeId, FontChoice, LyricCardStyle, ShareRatio, Track } from "../types/music";
import { ExtractedPalette } from "./colorExtractor";

function getTheme(id: CardThemeId): CardThemeDef {
  return CARD_THEMES.find((t) => t.id === id) || CARD_THEMES[0];
}

function getFontFamily(style: FontChoice): string {
  if (style === "condensed") return '"Barlow Condensed", "DM Sans", sans-serif';
  if (style === "serif") return '"Newsreader", Georgia, serif';
  return '"DM Sans", sans-serif';
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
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
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function renderShareLyricsCanvas(params: {
  track: Track;
  lines: string[];
  style: LyricCardStyle;
  ratio: ShareRatio;
  font: FontChoice;
  palette: ExtractedPalette;
  solidColor: { bg: string; text: string; muted: string };
  showWatermark: boolean;
}): Promise<HTMLCanvasElement> {
  const { track, lines, style, ratio, font, palette, solidColor, showWatermark } = params;
  const spec = SHARE_RATIOS.find((r) => r.id === ratio) || SHARE_RATIOS[2];
  const canvas = document.createElement("canvas");
  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext("2d")!;

  const pad = Math.round(spec.width * 0.08);
  const innerW = spec.width - pad * 2;
  const displayFont = getFontFamily(font);

  let textColor = "#FFFFFF";
  let mutedColor = "rgba(255,255,255,0.72)";
  let borderColor = "rgba(255,255,255,0.22)";

  if (style === "pekat") {
    ctx.fillStyle = solidColor.bg;
    ctx.fillRect(0, 0, spec.width, spec.height);
    textColor = solidColor.text;
    mutedColor = solidColor.muted;
    borderColor = solidColor.text === "#181614" ? "rgba(24,22,20,0.18)" : "rgba(255,255,255,0.18)";
  } else if (style === "gradien") {
    const grad = ctx.createLinearGradient(0, 0, spec.width, spec.height);
    grad.addColorStop(0, palette.primary);
    grad.addColorStop(1, palette.secondary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, spec.width, spec.height);
  } else {
    // Glass: deep extracted backdrop + clean translucent inner card
    const grad = ctx.createLinearGradient(0, 0, 0, spec.height);
    grad.addColorStop(0, palette.primary);
    grad.addColorStop(1, palette.secondary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, spec.width, spec.height);

    ctx.save();
    roundRectPath(ctx, pad * 0.65, pad * 0.65, spec.width - pad * 1.3, spec.height - pad * 1.3, 36);
    ctx.fillStyle = "rgba(255,255,255,0.13)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.26)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Header: mini cover + track title & artist
  const coverSize = Math.round(spec.width * 0.125);
  const headerY = pad + (style === "glass" ? 28 : 10);
  const img = await loadImage(track.cover);
  ctx.save();
  roundRectPath(ctx, pad, headerY, coverSize, coverSize, 16);
  ctx.clip();
  if (img) {
    ctx.drawImage(img, pad, headerY, coverSize, coverSize);
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(pad, headerY, coverSize, coverSize);
  }
  ctx.restore();

  const infoX = pad + coverSize + 24;
  const infoW = innerW - coverSize - 24;
  ctx.fillStyle = textColor;
  ctx.font = `700 ${Math.round(spec.width * 0.036)}px "DM Sans", sans-serif`;
  ctx.fillText(wrapText(ctx, track.title, infoW)[0] || track.title, infoX, headerY + coverSize * 0.44);

  ctx.fillStyle = mutedColor;
  ctx.font = `500 ${Math.round(spec.width * 0.028)}px "DM Sans", sans-serif`;
  ctx.fillText(track.artist, infoX, headerY + coverSize * 0.8);

  // Selected lyric lines centered
  const lyricSize =
    ratio === "9:16"
      ? Math.round(spec.width * 0.068)
      : ratio === "4:5"
        ? Math.round(spec.width * 0.06)
        : Math.round(spec.width * 0.056);

  ctx.font = `${font === "serif" ? "italic 500" : "700"} ${lyricSize}px ${displayFont}`;
  ctx.fillStyle = textColor;

  const wrapped: string[] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    wrapped.push(...wrapText(ctx, line.trim(), innerW));
  }

  const lineHeight = Math.round(lyricSize * 1.28);
  const blockH = wrapped.slice(0, 10).length * lineHeight;
  const startY = Math.round((spec.height - blockH) / 2 + lineHeight * 0.72);

  wrapped.slice(0, 10).forEach((ln, idx) => {
    ctx.fillText(ln, pad, startY + idx * lineHeight);
  });

  // Footer watermark
  const footerY = spec.height - pad - (style === "glass" ? 20 : 0);
  ctx.fillStyle = borderColor;
  ctx.fillRect(pad, footerY - 54, innerW, 2);

  ctx.fillStyle = mutedColor;
  ctx.font = `600 ${Math.round(spec.width * 0.024)}px "DM Sans", sans-serif`;
  ctx.fillText(track.genre.toUpperCase(), pad, footerY - 12);

  if (showWatermark) {
    ctx.textAlign = "right";
    ctx.fillStyle = textColor;
    ctx.font = `700 ${Math.round(spec.width * 0.028)}px ${displayFont}`;
    ctx.fillText("MELODRA", spec.width - pad, footerY - 12);
    ctx.textAlign = "left";
  }

  return canvas;
}

export interface WrappedStats {
  periodLabel: string;
  totalPlays: number;
  totalMinutes: number;
  topTrack: { title: string; artist: string; cover: string; plays: number } | null;
  topArtist: { name: string; plays: number } | null;
  topGenre: string;
  topArtists: { name: string; plays: number }[];
}

export async function renderWrappedCanvas(params: {
  stats: WrappedStats;
  themeId: CardThemeId;
  userName: string;
  showWatermark: boolean;
}): Promise<HTMLCanvasElement> {
  const { stats, themeId, userName, showWatermark } = params;
  const theme = getTheme(themeId);
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, width, height);

  const pad = 80;
  const innerW = width - pad * 2;
  const displayFont = getFontFamily(theme.fontStyle);

  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  // Header
  ctx.fillStyle = theme.muted;
  ctx.font = `700 28px "DM Sans", sans-serif`;
  ctx.fillText(stats.periodLabel.toUpperCase(), pad, 138);

  if (showWatermark) {
    ctx.textAlign = "right";
    ctx.fillStyle = theme.accent;
    ctx.font = `700 32px ${displayFont}`;
    ctx.fillText("MELODRA", width - pad, 138);
    ctx.textAlign = "left";
  }

  ctx.fillStyle = theme.border;
  ctx.fillRect(pad, 168, innerW, 2);

  // Title
  ctx.fillStyle = theme.text;
  ctx.font = `700 112px ${displayFont}`;
  ctx.fillText("Wrapped", pad, 304);

  ctx.fillStyle = theme.muted;
  ctx.font = `500 34px "DM Sans", sans-serif`;
  ctx.fillText(userName, pad, 362);

  // Artwork
  const coverSize = 580;
  const coverX = pad;
  const coverY = 420;
  const img = await loadImage(stats.topTrack?.cover || "");
  ctx.save();
  roundRectPath(ctx, coverX, coverY, coverSize, coverSize, 20);
  ctx.clip();
  if (img) {
    ctx.drawImage(img, coverX, coverY, coverSize, coverSize);
  } else {
    ctx.fillStyle = theme.surface;
    ctx.fillRect(coverX, coverY, coverSize, coverSize);
  }
  ctx.restore();

  // Accent block on right side of cover
  const sideX = coverX + coverSize + 40;
  const sideW = innerW - coverSize - 40;
  ctx.fillStyle = theme.accent;
  roundRectPath(ctx, sideX, coverY, sideW, 260, 20);
  ctx.fill();

  const accentInk = theme.id === "neon" || theme.id === "mono" || theme.id === "rose" || theme.id === "grape" || theme.id === "sunset"
    ? "#111110"
    : "#FFFFFF";
  ctx.fillStyle = accentInk;
  ctx.font = `700 22px "DM Sans", sans-serif`;
  ctx.fillText("PUTAR", sideX + 28, coverY + 62);
  ctx.font = `700 84px ${displayFont}`;
  ctx.fillText(String(stats.totalPlays), sideX + 28, coverY + 158);
  ctx.font = `600 24px "DM Sans", sans-serif`;
  ctx.fillText("TRACKS", sideX + 28, coverY + 218);

  ctx.fillStyle = theme.surface;
  roundRectPath(ctx, sideX, coverY + 290, sideW, 290, 20);
  ctx.fill();

  ctx.fillStyle = theme.muted;
  ctx.font = `700 22px "DM Sans", sans-serif`;
  ctx.fillText("MENIT", sideX + 28, coverY + 352);
  ctx.fillStyle = theme.text;
  ctx.font = `700 80px ${displayFont}`;
  ctx.fillText(String(stats.totalMinutes), sideX + 28, coverY + 444);
  ctx.fillStyle = theme.accent;
  ctx.font = `700 32px ${displayFont}`;
  ctx.fillText(stats.topGenre || "-", sideX + 28, coverY + 528);

  // Top Track section
  ctx.fillStyle = theme.border;
  ctx.fillRect(pad, 1080, innerW, 2);

  ctx.fillStyle = theme.muted;
  ctx.font = `700 26px "DM Sans", sans-serif`;
  ctx.fillText("01 / TOP TRACK", pad, 1152);
  ctx.fillStyle = theme.text;
  ctx.font = `700 62px ${displayFont}`;
  const topTitle = stats.topTrack ? stats.topTrack.title : "Belum ada data";
  wrapText(ctx, topTitle, innerW)
    .slice(0, 2)
    .forEach((line, idx) => ctx.fillText(line, pad, 1230 + idx * 70));

  ctx.fillStyle = theme.muted;
  ctx.font = `500 36px "DM Sans", sans-serif`;
  ctx.fillText(stats.topTrack ? stats.topTrack.artist : "-", pad, 1380);

  // Top Artists
  ctx.fillStyle = theme.border;
  ctx.fillRect(pad, 1445, innerW, 2);

  ctx.fillStyle = theme.muted;
  ctx.font = `700 26px "DM Sans", sans-serif`;
  ctx.fillText("02 / TOP ARTIST", pad, 1516);

  const artists = stats.topArtists.slice(0, 3);
  if (artists.length === 0) {
    ctx.fillStyle = theme.muted;
    ctx.font = `500 36px ${displayFont}`;
    ctx.fillText("Putar musik untuk mengisi daftar ini", pad, 1590);
  } else {
    artists.forEach((a, i) => {
      ctx.fillStyle = theme.text;
      ctx.font = `700 46px ${displayFont}`;
      ctx.fillText(`${String(i + 1).padStart(2, "0")}  ${a.name}`, pad, 1600 + i * 78);
      ctx.textAlign = "right";
      ctx.fillStyle = theme.accent;
      ctx.font = `700 32px "DM Sans", sans-serif`;
      ctx.fillText(`${a.plays}x`, width - pad, 1600 + i * 78);
      ctx.textAlign = "left";
    });
  }

  return canvas;
}

export async function downloadCanvasPng(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  const url = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function shareCanvasImage(
  canvas: HTMLCanvasElement,
  filename: string,
  title: string,
  text: string
): Promise<"shared" | "downloaded" | "cancelled"> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return "cancelled";

  const file = new File([blob], filename, { type: "image/png" });
  if (typeof navigator.share === "function" && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ title, text, files: [file] });
      return "shared";
    } catch (err) {
      if ((err as DOMException)?.name === "AbortError") {
        return "cancelled";
      }
    }
  }

  await downloadCanvasPng(canvas, filename);
  return "downloaded";
}
