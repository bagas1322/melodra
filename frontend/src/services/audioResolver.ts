import { StreamQuality, Track } from "../types/music";

/**
 * Daftar instance publik Piped API (urutan prioritas).
 * Cukup tambah/hapus/ganti URL di array ini jika suatu instance sedang down.
 */
export const PIPED_INSTANCES: readonly string[] = [
  "https://pipedapi.kavin.rocks",
  "https://pipedapi.adminforge.de",
  "https://api.piped.private.coffee",
  "https://pipedapi.smnz.de",
  "https://pipedapi.in.projectsegfau.lt",
];

/**
 * Daftar instance publik Invidious API (urutan prioritas fallback).
 * Cukup tambah/hapus/ganti URL di array ini jika suatu instance sedang down.
 */
export const INVIDIOUS_INSTANCES: readonly string[] = [
  "https://inv.nadeko.net",
  "https://invidious.nerdvpn.de",
  "https://invidious.jing.rocks",
  "https://yt.artemislena.eu",
];

const CACHE_TTL_MS = 30 * 60 * 1000;
const INSTANCE_TIMEOUT_MS = 4500;
const OFFLINE_CACHE_NAME = "melodra-audio-offline";

export interface NormalizedAudioStream {
  url: string;
  mimeType: string;
  bitrate: number;
  codec?: string;
}

export interface ResolvedAudioSource {
  mode: "stream" | "iframe";
  videoId: string;
  streamUrl?: string;
  mime?: string;
  bitrate?: number;
  duration?: number;
  title?: string;
  instance?: string;
  source: "offline" | "piped" | "invidious" | "iframe";
}

interface CacheEntry {
  value: ResolvedAudioSource;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry>();
const inflightMap = new Map<string, Promise<ResolvedAudioSource | null>>();

function makeCacheKey(track: Pick<Track, "artist" | "title">, quality: StreamQuality): string {
  return `${track.artist.trim().toLowerCase()}::${track.title.trim().toLowerCase()}::${quality}`;
}

function getFromCache(key: string): ResolvedAudioSource | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.value;
}

function setInCache(key: string, value: ResolvedAudioSource): void {
  if (memoryCache.size > 200) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey) memoryCache.delete(firstKey);
  }
  memoryCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = INSTANCE_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

async function checkOfflineCache(track: Track): Promise<ResolvedAudioSource | null> {
  if (typeof caches === "undefined") return null;
  try {
    const cache = await caches.open(OFFLINE_CACHE_NAME);
    const keyUrl = `/__offline_audio__/${encodeURIComponent(track.id)}`;
    const match = await cache.match(keyUrl);
    if (!match) return null;
    const blob = await match.blob();
    if (!blob || blob.size === 0) return null;
    return {
      mode: "stream",
      videoId: track.id,
      streamUrl: URL.createObjectURL(blob),
      mime: blob.type || "audio/mp4",
      duration: track.duration || 0,
      source: "offline",
    };
  } catch {
    return null;
  }
}

function extractVideoIdFromUrl(rawUrl: string): string {
  const match = rawUrl.match(/[?&]v=([a-zA-Z0-9_-]{11})|\/watch\/([a-zA-Z0-9_-]{11})/);
  return match?.[1] || match?.[2] || "";
}

function normalizeBitrate(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 0;
  // Piped/Invidious return bps (e.g. 128000); convert to kbps.
  return num > 1000 ? Math.round(num / 1000) : Math.round(num);
}

function isSupportedMime(mime: string, preferMp4: boolean): boolean {
  const lower = mime.toLowerCase();
  if (preferMp4) {
    return lower.includes("mp4") || lower.includes("m4a") || lower.includes("aac");
  }
  return (
    lower.includes("webm") ||
    lower.includes("opus") ||
    lower.includes("mp4") ||
    lower.includes("m4a") ||
    lower.includes("aac")
  );
}

export function pickBestAudioStream(
  streams: NormalizedAudioStream[],
  quality: StreamQuality,
  preferMp4 = false
): NormalizedAudioStream | null {
  const valid = streams.filter((s) => Boolean(s.url) && isSupportedMime(s.mimeType, preferMp4));
  const pool = valid.length > 0 ? valid : streams.filter((s) => Boolean(s.url));
  if (pool.length === 0) return null;

  const sortedAsc = [...pool].sort((a, b) => a.bitrate - b.bitrate);

  if (quality === "data_saver") {
    const under64 = sortedAsc.filter((s) => s.bitrate > 0 && s.bitrate <= 64);
    return under64[under64.length - 1] || sortedAsc[0];
  }

  if (quality === "youtube" || quality === "standard") {
    const preferred = pool.filter((s) => s.bitrate >= 96 && s.bitrate <= 170);
    if (preferred.length > 0) {
      return preferred.sort((a, b) => b.bitrate - a.bitrate)[0];
    }
  }

  // Tier tinggi (cd / hi_res / atmos) memilih bitrate audio tertinggi yang tersedia.
  return sortedAsc[sortedAsc.length - 1];
}

interface PipedSearchResponse {
  items?: Array<{
    url?: string;
    type?: string;
    title?: string;
    duration?: number;
  }>;
}

interface PipedStreamsResponse {
  title?: string;
  duration?: number;
  audioStreams?: Array<{
    url?: string;
    mimeType?: string;
    bitrate?: number;
    codec?: string;
  }>;
}

const BAD_RESULT_KEYWORDS = [
  "1 hour",
  "10 hour",
  "loop",
  "playlist",
  "compilation",
  "full album",
  "medley",
  "mix",
  "mashup",
  "reaction",
  "karaoke",
  "slowed",
  "reverb",
  "sped up",
  "nightcore",
  "extended",
  "cover",
  "live",
  "concert",
  "podcast",
  "instrumental",
  "remix",
  "8d",
  "parody",
  "shorts",
];

const NOISE_RE =
  /\s*[([](?:official(?:\s+(?:music\s+)?video|\s+audio|\s+lyric(?:\s+video)?)|lyrics?|audio|mv|hd|hq|4k|remaster(?:ed)?|acoustic|explicit|clean|radio\s+edit|version|feat\.?[^)\]]*|ft\.?[^)\]]*)[)\]]/gi;

const STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "and",
  "of",
  "in",
  "on",
  "to",
  "for",
  "feat",
  "ft",
  "x",
  "vs",
  "official",
  "audio",
  "lyric",
  "lyrics",
  "video",
  "mv",
]);

function cleanMatchText(raw: string): string {
  return (raw || "")
    .replace(NOISE_RE, " ")
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchKeywords(raw: string): Set<string> {
  return new Set(cleanMatchText(raw).split(" ").filter((w) => w.length > 1 && !STOP_WORDS.has(w)));
}

function pickBestSearchCandidate<
  T extends { title?: string; duration?: number; uploaderName?: string; author?: string },
>(
  items: T[],
  expectedTitle: string,
  expectedDuration: number,
  expectedArtist = ""
): T | undefined {
  if (items.length === 0) return undefined;
  const expLower = cleanMatchText(expectedTitle);
  const expTitleKw = matchKeywords(expectedTitle);
  const expArtistKw = matchKeywords(expectedArtist);

  // Hard duration tolerance pre-filter: strict <= 12s, max <= 15s
  let pool = items;
  if (expectedDuration > 30) {
    const strict = items.filter((it) => {
      const d = Number(it.duration || 0);
      return d > 0 && Math.abs(d - expectedDuration) <= 12;
    });
    if (strict.length > 0) {
      pool = strict;
    } else {
      const relaxed = items.filter((it) => {
        const d = Number(it.duration || 0);
        return d > 0 && Math.abs(d - expectedDuration) <= 15;
      });
      if (relaxed.length > 0) {
        pool = relaxed;
      } else {
        return undefined;
      }
    }
  } else {
    pool = items.filter((it) => {
      const d = Number(it.duration || 0);
      return d === 0 || d <= 600;
    });
    if (pool.length === 0) return undefined;
  }

  // Hard title & artist gate: reject unrelated songs even if duration matches
  pool = pool.filter((item) => {
    const rawTitle = String(item.title || "");
    const rawChannel = String(item.uploaderName || item.author || "");
    const channelLower = rawChannel.toLowerCase();
    const isOfficialChannel =
      channelLower.includes("- topic") ||
      channelLower.endsWith("topic") ||
      channelLower.includes("vevo");

    if (expTitleKw.size > 0) {
      const candKw = matchKeywords(rawTitle);
      let hits = 0;
      expTitleKw.forEach((kw) => {
        if (candKw.has(kw)) hits += 1;
      });
      if (hits / expTitleKw.size < 0.5) return false;
    }
    if (expArtistKw.size > 0 && !isOfficialChannel) {
      const combinedKw = matchKeywords(`${rawTitle} ${rawChannel}`);
      let artistHits = 0;
      expArtistKw.forEach((kw) => {
        if (combinedKw.has(kw)) artistHits += 1;
      });
      if (artistHits === 0) return false;
    }
    return true;
  });
  if (pool.length === 0) return undefined;

  const scored = pool.map((item) => {
    const rawTitle = String(item.title || "");
    const rawChannel = String(item.uploaderName || item.author || "");
    const title = rawTitle.toLowerCase();
    const channel = rawChannel.toLowerCase();
    const dur = Number(item.duration || 0);
    let score = 0;

    // Strict title keyword match so wrong tracks (like mismatches on "Mabuw Dhuwur") are rejected.
    if (expTitleKw.size > 0) {
      const candKw = matchKeywords(rawTitle);
      let hits = 0;
      expTitleKw.forEach((kw) => {
        if (candKw.has(kw)) hits += 1;
      });
      const overlap = hits / expTitleKw.size;
      if (overlap < 0.5) score -= 220;
      else score += overlap * 120;
    }
    if (expLower && cleanMatchText(rawTitle).includes(expLower)) score += 45;

    // Artist match across video title + uploader/channel.
    if (expArtistKw.size > 0) {
      const candCombinedKw = matchKeywords(`${rawTitle} ${rawChannel}`);
      let hits = 0;
      expArtistKw.forEach((kw) => {
        if (candCombinedKw.has(kw)) hits += 1;
      });
      const artistOverlap = hits / expArtistKw.size;
      if (artistOverlap >= 0.5) score += artistOverlap * 75;
      else score -= 90;
    }

    const channelNorm = cleanMatchText(rawChannel);
    const artistNorm = cleanMatchText(expectedArtist);
    const isTopic =
      channel.includes("- topic") || channel.endsWith("topic") || channel.includes(" - topic");
    const isVevo = channel.includes("vevo");
    const isExactArtistChannel =
      Boolean(artistNorm) &&
      (channelNorm === artistNorm || channelNorm.startsWith(`${artistNorm} `));

    if (isTopic || isVevo || isExactArtistChannel) {
      // Strongly prefer genuine Topic / VEVO / Artist uploads over bait re-uploaders
      score += 220;
    } else if (channelNorm && artistNorm) {
      // Penalize random third-party channels claiming "Official Audio"
      score -= 110;
    }

    for (const kw of BAD_RESULT_KEYWORDS) {
      if (title.includes(kw) && !expLower.includes(kw)) {
        score -= kw === "live" || kw === "cover" ? 40 : 90;
      }
    }
    if (title.includes("official audio") || title.includes("lyric")) {
      score += isTopic || isVevo || isExactArtistChannel ? 24 : -25;
    }

    // Strict duration validation: <= 4s gets top score, > 12-15s penalized heavily.
    if (expectedDuration > 30 && dur > 0) {
      const diff = Math.abs(dur - expectedDuration);
      if (diff <= 4) score += 130;
      else if (diff <= 10) score += 85;
      else if (diff <= 15) score += 10;
      else score -= Math.min(260, 120 + diff * 1.8);
      if (dur > expectedDuration + 20) score -= 180;
      if (dur > expectedDuration * 1.3 + 20) score -= 240;
    } else if (dur > 0) {
      if (dur > 420) score -= 200;
      else if (dur > 325) score -= 120;
      else if (dur >= 120 && dur <= 300) score += 20;
    }
    return { item, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0] && scored[0].score > -60 ? scored[0].item : undefined;
}

async function resolveViaPiped(
  query: string,
  quality: StreamQuality,
  preferMp4: boolean,
  expectedTitle: string,
  expectedDuration: number,
  expectedArtist = ""
): Promise<{ resolved?: ResolvedAudioSource; videoId?: string }> {
  let fallbackVideoId = "";
  let fallbackDuration = 0;

  for (const instance of PIPED_INSTANCES) {
    try {
      const searchUrl = `${instance}/search?q=${encodeURIComponent(query)}&filter=music_songs`;
      const search = await fetchJsonWithTimeout<PipedSearchResponse>(searchUrl);
      const candidates = (search.items || []).filter((i) => i.url && (i.type === "stream" || !i.type));
      const first = pickBestSearchCandidate(
        candidates,
        expectedTitle,
        expectedDuration,
        expectedArtist
      );
      const videoId = first?.url ? extractVideoIdFromUrl(first.url) : "";
      if (!videoId) continue;

      if (!fallbackVideoId) {
        fallbackVideoId = videoId;
        fallbackDuration = first?.duration || 0;
      }

      const streamData = await fetchJsonWithTimeout<PipedStreamsResponse>(
        `${instance}/streams/${encodeURIComponent(videoId)}`
      );
      const normalized: NormalizedAudioStream[] = (streamData.audioStreams || [])
        .filter((s) => Boolean(s.url))
        .map((s) => ({
          url: String(s.url),
          mimeType: String(s.mimeType || "audio/mp4"),
          bitrate: normalizeBitrate(s.bitrate),
          codec: s.codec,
        }));

      const picked = pickBestAudioStream(normalized, quality, preferMp4);
      if (picked) {
        return {
          resolved: {
            mode: "stream",
            videoId,
            streamUrl: picked.url,
            mime: picked.mimeType,
            bitrate: picked.bitrate,
            duration: streamData.duration || fallbackDuration,
            title: streamData.title,
            instance,
            source: "piped",
          },
          videoId,
        };
      }
    } catch {
      // Lewati instance yang lambat/CORS/error tanpa menampilkan error ke pengguna.
    }
  }

  return { videoId: fallbackVideoId || undefined };
}

interface InvidiousSearchItem {
  type?: string;
  videoId?: string;
  title?: string;
  lengthSeconds?: number;
}

interface InvidiousVideoResponse {
  title?: string;
  lengthSeconds?: number;
  adaptiveFormats?: Array<{
    url?: string;
    type?: string;
    bitrate?: string | number;
    audioQuality?: string;
  }>;
}

async function resolveViaInvidious(
  query: string,
  quality: StreamQuality,
  preferMp4: boolean,
  expectedTitle: string,
  expectedDuration: number,
  knownVideoId?: string,
  expectedArtist = ""
): Promise<{ resolved?: ResolvedAudioSource; videoId?: string }> {
  let fallbackVideoId = knownVideoId || "";
  let fallbackDuration = 0;

  for (const instance of INVIDIOUS_INSTANCES) {
    try {
      let videoId = fallbackVideoId;
      if (!videoId) {
        const results = await fetchJsonWithTimeout<InvidiousSearchItem[]>(
          `${instance}/api/v1/search?q=${encodeURIComponent(query)}&type=video`
        );
        const candidates = (results || [])
          .filter((i) => i.videoId)
          .map((i) => ({ ...i, duration: i.lengthSeconds }));
        const first = pickBestSearchCandidate(
          candidates,
          expectedTitle,
          expectedDuration,
          expectedArtist
        );
        if (!first?.videoId) continue;
        videoId = first.videoId;
        fallbackVideoId = videoId;
        fallbackDuration = first.lengthSeconds || 0;
      }

      const data = await fetchJsonWithTimeout<InvidiousVideoResponse>(
        `${instance}/api/v1/videos/${encodeURIComponent(videoId)}`
      );
      const audioFormats: NormalizedAudioStream[] = (data.adaptiveFormats || [])
        .filter((f) => Boolean(f.url) && String(f.type || "").toLowerCase().startsWith("audio/"))
        .map((f) => ({
          url: String(f.url),
          mimeType: String(f.type || "audio/mp4").split(";")[0],
          bitrate: normalizeBitrate(f.bitrate),
        }));

      const picked = pickBestAudioStream(audioFormats, quality, preferMp4);
      if (picked) {
        return {
          resolved: {
            mode: "stream",
            videoId,
            streamUrl: picked.url,
            mime: picked.mimeType,
            bitrate: picked.bitrate,
            duration: data.lengthSeconds || fallbackDuration,
            title: data.title,
            instance,
            source: "invidious",
          },
          videoId,
        };
      }
    } catch {
      // Lanjut otomatis ke instance berikutnya.
    }
  }

  return { videoId: fallbackVideoId || undefined };
}

export async function resolveAudioSource(
  track: Track,
  quality: StreamQuality,
  options?: { preferMp4?: boolean; skipCache?: boolean }
): Promise<ResolvedAudioSource | null> {
  const preferMp4 = Boolean(options?.preferMp4);
  const cacheKey = makeCacheKey(track, quality);

  if (!options?.skipCache) {
    const cached = getFromCache(cacheKey);
    if (cached) return cached;

    const inflight = inflightMap.get(cacheKey);
    if (inflight) return inflight;
  }

  const task = (async (): Promise<ResolvedAudioSource | null> => {
    const offline = await checkOfflineCache(track);
    if (offline) {
      setInCache(cacheKey, offline);
      return offline;
    }

    const cleanTitle = track.title.replace(NOISE_RE, " ").trim() || track.title.trim();
    const cleanArtist = track.artist.replace(NOISE_RE, " ").trim() || track.artist.trim();
    const query = `"${cleanArtist} - ${cleanTitle} official audio"`.trim();

    // Tier 1: Same-origin Vercel Serverless CORS proxy (/api/stream?v=...)
    const tryProxyUrl = async (videoId: string, directUrl?: string): Promise<string | null> => {
      const proxyPath = directUrl
        ? `/api/stream?url=${encodeURIComponent(directUrl)}`
        : `/api/stream?v=${encodeURIComponent(videoId)}`;
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 3200);
      try {
        const probe = await fetch(proxyPath, { method: "HEAD", signal: ctrl.signal });
        const ct = probe.headers.get("content-type") || "";
        if (probe.ok && !ct.includes("text/html")) {
          return proxyPath;
        }
      } catch {
        // Not running on Vercel / proxy unavailable — fall through to Tier 2 direct race
      } finally {
        window.clearTimeout(timer);
      }
      return null;
    };

    const piped = await resolveViaPiped(
      query,
      quality,
      preferMp4,
      cleanTitle,
      track.duration || 0,
      cleanArtist
    );
    if (piped.resolved) {
      // Prefer routing through Tier 1 proxy when available so CORS / Audio Lab / Video Export always work
      const proxied = await tryProxyUrl(piped.resolved.videoId, piped.resolved.streamUrl);
      const finalSource: ResolvedAudioSource = proxied
        ? { ...piped.resolved, streamUrl: proxied }
        : piped.resolved;
      setInCache(cacheKey, finalSource);
      return finalSource;
    }

    const invidious = await resolveViaInvidious(
      query,
      quality,
      preferMp4,
      cleanTitle,
      track.duration || 0,
      piped.videoId,
      cleanArtist
    );
    if (invidious.resolved) {
      const proxied = await tryProxyUrl(invidious.resolved.videoId, invidious.resolved.streamUrl);
      const finalSource: ResolvedAudioSource = proxied
        ? { ...invidious.resolved, streamUrl: proxied }
        : invidious.resolved;
      setInCache(cacheKey, finalSource);
      return finalSource;
    }

    const fallbackVideoId = invidious.videoId || piped.videoId;
    if (fallbackVideoId) {
      // Try Tier 1 server-side race for this videoId before surrendering to Tier 3 YouTube IFrame
      const proxiedById = await tryProxyUrl(fallbackVideoId);
      if (proxiedById) {
        const proxyResolved: ResolvedAudioSource = {
          mode: "stream",
          videoId: fallbackVideoId,
          streamUrl: proxiedById,
          mime: "audio/mp4",
          duration: track.duration || 0,
          source: "piped",
        };
        setInCache(cacheKey, proxyResolved);
        return proxyResolved;
      }

      const iframeFallback: ResolvedAudioSource = {
        mode: "iframe",
        videoId: fallbackVideoId,
        duration: track.duration || 0,
        source: "iframe",
      };
      setInCache(cacheKey, iframeFallback);
      return iframeFallback;
    }

    return null;
  })();

  if (!options?.skipCache) {
    inflightMap.set(cacheKey, task);
  }
  try {
    return await task;
  } finally {
    if (!options?.skipCache && inflightMap.get(cacheKey) === task) {
      inflightMap.delete(cacheKey);
    }
  }
}

export function prefetchAudioSource(track: Track, quality: StreamQuality): void {
  void resolveAudioSource(track, quality).catch(() => {
    // Background preload best-effort.
  });
}

export function clearResolvedAudioCache(): void {
  memoryCache.clear();
}
