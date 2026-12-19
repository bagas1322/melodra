import { fetchLyrics } from "./api";
import { resolveAudioSource } from "./audioResolver";
import { Playlist, StreamQuality, Track } from "../types/music";

const OFFLINE_AUDIO_CACHE = "melodra-audio-offline";
const OFFLINE_LYRICS_PREFIX = "melodra_offline_lyrics_v1:";
const OFFLINE_INDEX_KEY = "melodra_offline_playlists_v1";

export interface OfflinePlaylistMeta {
  id: string;
  name: string;
  trackCount: number;
  cachedAudioCount: number;
  trackIds: string[];
  downloadedAt: number;
}

function readOfflineIndex(): Record<string, OfflinePlaylistMeta> {
  try {
    const raw = localStorage.getItem(OFFLINE_INDEX_KEY);
    return raw ? (JSON.parse(raw) as Record<string, OfflinePlaylistMeta>) : {};
  } catch {
    return {};
  }
}

function writeOfflineIndex(index: Record<string, OfflinePlaylistMeta>): void {
  try {
    localStorage.setItem(OFFLINE_INDEX_KEY, JSON.stringify(index));
  } catch {
    // Ignore storage quota errors.
  }
}

export function getOfflinePlaylistMeta(playlistId: string): OfflinePlaylistMeta | null {
  return readOfflineIndex()[playlistId] || null;
}

export async function downloadPlaylistOffline(
  playlist: { id: string; name: string; tracks: Track[] },
  quality: StreamQuality,
  onProgress?: (done: number, total: number, currentTitle: string) => void
): Promise<OfflinePlaylistMeta> {
  const tracks = playlist.tracks;
  let cachedAudioCount = 0;
  let cache: Cache | null = null;

  if (typeof caches !== "undefined") {
    try {
      cache = await caches.open(OFFLINE_AUDIO_CACHE);
    } catch {
      cache = null;
    }
  }

  for (let i = 0; i < tracks.length; i++) {
    const track = tracks[i];
    onProgress?.(i, tracks.length, track.title);

    // Cache lyrics best-effort in localStorage.
    try {
      const lyr = await fetchLyrics(track);
      if (lyr?.lines?.length) {
        localStorage.setItem(OFFLINE_LYRICS_PREFIX + track.id, JSON.stringify(lyr));
      }
    } catch {
      // Ignore lyrics failures during offline bundling.
    }

    // Cache cover & audio stream best-effort in Cache Storage.
    if (cache) {
      if (track.cover) {
        try {
          const coverRes = await fetch(track.cover, { mode: "cors" });
          if (coverRes.ok) {
            await cache.put(track.cover, coverRes.clone());
          }
        } catch {
          // Ignore CORS cover failures.
        }
      }

      try {
        const keyUrl = `/__offline_audio__/${encodeURIComponent(track.id)}`;
        const existing = await cache.match(keyUrl);
        if (existing) {
          cachedAudioCount += 1;
        } else {
          const resolved = await resolveAudioSource(track, quality);
          if (resolved?.mode === "stream" && resolved.streamUrl) {
            const audioRes = await fetch(resolved.streamUrl);
            if (audioRes.ok) {
              await cache.put(keyUrl, audioRes.clone());
              cachedAudioCount += 1;
            }
          }
        }
      } catch {
        // Continue downloading remaining tracks even if one stream rejects CORS.
      }
    }

    onProgress?.(i + 1, tracks.length, track.title);
  }

  const meta: OfflinePlaylistMeta = {
    id: playlist.id,
    name: playlist.name,
    trackCount: tracks.length,
    cachedAudioCount,
    trackIds: tracks.map((t) => t.id),
    downloadedAt: Date.now(),
  };

  const index = readOfflineIndex();
  index[playlist.id] = meta;
  writeOfflineIndex(index);
  return meta;
}

export async function removeOfflinePlaylist(playlistId: string): Promise<void> {
  const index = readOfflineIndex();
  const meta = index[playlistId];
  if (meta && typeof caches !== "undefined") {
    try {
      const cache = await caches.open(OFFLINE_AUDIO_CACHE);
      await Promise.all(
        meta.trackIds.map(async (tid) => {
          await cache.delete(`/__offline_audio__/${encodeURIComponent(tid)}`);
          try {
            localStorage.removeItem(OFFLINE_LYRICS_PREFIX + tid);
          } catch {
            // ignore
          }
        })
      );
    } catch {
      // ignore
    }
  }
  delete index[playlistId];
  writeOfflineIndex(index);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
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

function drawRoundedRect(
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

export async function generatePlaylistShareCardPng(playlist: {
  name: string;
  creator: string;
  cover?: string;
  coverColor?: string;
  tracks: Track[];
}): Promise<void> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Editorial dark backdrop tinted with playlist cover color
  const baseColor = playlist.coverColor || "#20242c";
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, baseColor);
  grad.addColorStop(0.55, "#111216");
  grad.addColorStop(1, "#090a0d");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative glow orb
  const orb = ctx.createRadialGradient(W * 0.5, 520, 80, W * 0.5, 520, 560);
  orb.addColorStop(0, "rgba(255,255,255,0.12)");
  orb.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = orb;
  ctx.fillRect(0, 0, W, H);

  // Top brand tag
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = "700 32px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("MELODRA PLAYLIST", W / 2, 160);

  // 2x2 cover grid (or single cover fallback)
  const gridSize = 620;
  const gx = (W - gridSize) / 2;
  const gy = 230;
  ctx.save();
  drawRoundedRect(ctx, gx, gy, gridSize, gridSize, 48);
  ctx.clip();

  const coverSources = Array.from(
    new Set(
      [
        ...(playlist.cover ? [playlist.cover] : []),
        ...playlist.tracks.map((t) => t.cover).filter(Boolean),
      ].slice(0, 4)
    )
  );
  const imgs = await Promise.all(coverSources.map(loadImage));
  const validImgs = imgs.filter((im): im is HTMLImageElement => Boolean(im));

  if (validImgs.length >= 4) {
    const half = gridSize / 2;
    ctx.drawImage(validImgs[0], gx, gy, half, half);
    ctx.drawImage(validImgs[1], gx + half, gy, half, half);
    ctx.drawImage(validImgs[2], gx, gy + half, half, half);
    ctx.drawImage(validImgs[3], gx + half, gy + half, half, half);
  } else if (validImgs.length > 0) {
    ctx.drawImage(validImgs[0], gx, gy, gridSize, gridSize);
  } else {
    ctx.fillStyle = baseColor;
    ctx.fillRect(gx, gy, gridSize, gridSize);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = "700 120px Inter, system-ui, sans-serif";
    ctx.fillText("♫", W / 2, gy + gridSize / 2 + 40);
  }
  ctx.restore();

  // Playlist title & meta
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 68px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  const safeTitle = playlist.name.length > 26 ? `${playlist.name.slice(0, 25)}…` : playlist.name;
  ctx.fillText(safeTitle, W / 2, 960);

  ctx.fillStyle = "rgba(255,255,255,0.68)";
  ctx.font = "500 34px Inter, system-ui, sans-serif";
  ctx.fillText(`${playlist.creator} · ${playlist.tracks.length} lagu`, W / 2, 1020);

  // Top 5 tracks editorial card
  const boxX = 110;
  const boxY = 1090;
  const boxW = W - 220;
  const boxH = 560;
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 36);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = "left";
  const topTracks = playlist.tracks.slice(0, 5);
  topTracks.forEach((tr, idx) => {
    const ry = boxY + 95 + idx * 96;
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.font = "700 30px Inter, system-ui, sans-serif";
    ctx.fillText(String(idx + 1).padStart(2, "0"), boxX + 46, ry);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 32px Inter, system-ui, sans-serif";
    const tName = tr.title.length > 28 ? `${tr.title.slice(0, 27)}…` : tr.title;
    ctx.fillText(tName, boxX + 114, ry - 4);

    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = "500 24px Inter, system-ui, sans-serif";
    const aName = tr.artist.length > 34 ? `${tr.artist.slice(0, 33)}…` : tr.artist;
    ctx.fillText(aName, boxX + 114, ry + 30);
  });

  // Footer
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.font = "600 28px Inter, system-ui, sans-serif";
  ctx.fillText("Dengarkan di melodra.vercel.app", W / 2, 1785);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `melodra-playlist-${playlist.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "share"}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportPlaylistForOfflineBackup(pl: Playlist): void {
  const blob = new Blob([JSON.stringify(pl, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${pl.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "playlist"}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
