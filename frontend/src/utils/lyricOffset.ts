import { LyricLine } from "../types/music";

const STORAGE_KEY = "melodra_lyric_offsets_v1";

/**
 * Kompensasi visual look-ahead kecil agar mata menangkap perpindahan baris
 * tepat saat vokal terdengar (tidak terasa telat).
 */
export const DEFAULT_VISUAL_LOOKAHEAD_SEC = 0.15;

function readMap(): Record<string, number> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function writeMap(map: Record<string, number>): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function getLyricOffset(trackId: string | undefined): number {
  if (!trackId) return 0;
  const val = readMap()[trackId];
  return typeof val === "number" && Number.isFinite(val) ? val : 0;
}

export function setLyricOffset(trackId: string | undefined, offsetSec: number): number {
  if (!trackId) return 0;
  const clamped = Math.round(Math.max(-5, Math.min(5, offsetSec)) * 10) / 10;
  const map = readMap();
  if (clamped === 0) {
    delete map[trackId];
  } else {
    map[trackId] = clamped;
  }
  writeMap(map);
  return clamped;
}

/**
 * Binary search O(log n) untuk menemukan indeks baris aktif berdasarkan timestamp efektif.
 */
export function findActiveLineBinary(lines: LyricLine[], effectiveTime: number): number {
  const len = lines.length;
  if (len === 0) return -1;
  let lo = 0;
  let hi = len - 1;
  let ans = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const lineTime = Number(lines[mid].time) || 0;
    if (lineTime <= effectiveTime) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}
