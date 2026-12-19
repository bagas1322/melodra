import { GroupedSearchResults, LyricsPayload, StreamQuality, Track } from "../types/music";

const DEFAULT_PROD_API = "https://melodra-api-production.up.railway.app";
const ENV_API = ((import.meta.env.VITE_API_BASE as string | undefined) || "").trim();
const API_BASE = (
  ENV_API || (import.meta.env.DEV ? "/api" : DEFAULT_PROD_API)
).replace(/\/+$/, "");

const CATALOG_CACHE_PREFIX = "melodra_cat_v1:";
const CATALOG_CACHE_TTL_MS = 15 * 60 * 1000;
const memoryCatalogCache = new Map<string, { data: unknown; ts: number }>();

function readCatalogCache<T>(key: string): T | null {
  const mem = memoryCatalogCache.get(key);
  if (mem && Date.now() - mem.ts < CATALOG_CACHE_TTL_MS) {
    return mem.data as T;
  }
  try {
    const raw = localStorage.getItem(CATALOG_CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: T; ts: number };
    if (!parsed || typeof parsed.ts !== "number") return null;
    memoryCatalogCache.set(key, parsed);
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCatalogCache<T>(key: string, data: T): void {
  const entry = { data, ts: Date.now() };
  memoryCatalogCache.set(key, entry);
  try {
    localStorage.setItem(CATALOG_CACHE_PREFIX + key, JSON.stringify(entry));
  } catch {
    // Ignore quota errors.
  }
}

async function getJson<T>(path: string, signal?: AbortSignal, timeoutMs = 10000): Promise<T> {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}${path}`, { signal: controller.signal });
    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const body = (await res.json()) as { detail?: string };
        if (body?.detail) detail = `${detail}: ${body.detail}`;
      } catch {
        // Response body may be plain text or empty.
      }
      throw new Error(detail);
    }
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      throw new Error(`Expected JSON from ${API_BASE}${path}`);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

async function getCachedJson<T>(path: string, timeoutMs = 10000): Promise<T> {
  const cached = readCatalogCache<T>(path);
  if (cached) {
    // Refresh in background (stale-while-revalidate) so UI renders instantly in 0ms.
    void getJson<T>(path, undefined, timeoutMs)
      .then((fresh) => writeCatalogCache(path, fresh))
      .catch(() => {
        // Keep stale cached data if network is slow.
      });
    return cached;
  }
  const fresh = await getJson<T>(path, undefined, timeoutMs);
  writeCatalogCache(path, fresh);
  return fresh;
}

export async function searchCatalogGrouped(
  query: string,
  limit = 20,
  signal?: AbortSignal
): Promise<GroupedSearchResults> {
  const q = encodeURIComponent(query.trim());
  const data = await getJson<{
    tracks?: Track[];
    artists?: GroupedSearchResults["artists"];
    albums?: GroupedSearchResults["albums"];
    playlists?: GroupedSearchResults["playlists"];
  }>(`/search?q=${q}&limit=${limit}`, signal);
  return {
    tracks: data.tracks || [],
    artists: data.artists || [],
    albums: data.albums || [],
    playlists: data.playlists || [],
  };
}

export async function searchTracks(query: string, limit = 20, signal?: AbortSignal): Promise<Track[]> {
  const grouped = await searchCatalogGrouped(query, limit, signal);
  return grouped.tracks;
}

export async function fetchCharts(region: "id" | "global", limit = 12): Promise<Track[]> {
  const path = `/charts?region=${region}&limit=${limit}`;
  const data = await getCachedJson<{ tracks: Track[] }>(path, 12000);
  return data.tracks || [];
}

export async function fetchGenreTracks(slug: string, limit = 12): Promise<Track[]> {
  const path = `/genre/${encodeURIComponent(slug)}?limit=${limit}`;
  const data = await getCachedJson<{ tracks: Track[] }>(path, 12000);
  return data.tracks || [];
}

export interface StreamResponse {
  id: string;
  cacheKey?: string;
  title: string;
  channel: string;
  duration: number;
  url: string;
  ext: string;
  mime?: string;
  abr: number;
  webpage_url: string;
  isPreview?: boolean;
}

export async function fetchAudioStream(
  track: Track,
  quality: StreamQuality | "m4a" | "mp4" | "preview",
  fresh = false
): Promise<{ streamUrl: string; meta: StreamResponse }> {
  const params = new URLSearchParams({
    title: track.title,
    artist: track.artist,
    quality,
  });
  if (track.duration && track.duration > 0) {
    params.set("duration", String(Math.round(track.duration)));
  }
  if (fresh) params.set("fresh", "1");
  const meta = await getJson<StreamResponse>(`/stream?${params.toString()}`, undefined, 15000);
  const bust = fresh ? `?t=${Date.now()}` : "";
  // Prefer short cached key route (/api/audio/<key>) over a 1.4KB signed query string.
  const proxyUrl = meta.cacheKey
    ? `${API_BASE}/audio/${encodeURIComponent(meta.cacheKey)}${bust}`
    : `${API_BASE}/audio-proxy?url=${encodeURIComponent(meta.url)}`;
  return { streamUrl: proxyUrl, meta };
}

export function prefetchAudioStream(track: Track, quality: StreamQuality): void {
  const params = new URLSearchParams({
    title: track.title,
    artist: track.artist,
    quality,
  });
  void fetch(`${API_BASE}/stream?${params.toString()}`).catch(() => {
    // Best-effort background warmup; ignore transient errors.
  });
}

export async function fetchVideoStream(
  track: Track
): Promise<{ url: string; title: string; webpage_url: string; thumbnail: string }> {
  const params = new URLSearchParams({
    title: track.title,
    artist: track.artist,
    q: `${track.artist} ${track.title}`,
  });
  const meta = await getJson<{
    url?: string;
    title?: string;
    webpage_url?: string;
    thumbnail?: string;
  }>(`/video-stream?${params.toString()}`);
  if (!meta.url) throw new Error("Direct MP4 video URL tidak ditemukan.");
  return {
    url: `${API_BASE}/audio-proxy?url=${encodeURIComponent(meta.url)}`,
    title: meta.title || track.title,
    webpage_url: meta.webpage_url || "",
    thumbnail: meta.thumbnail || "",
  };
}

export async function fetchLyrics(track: Track): Promise<LyricsPayload> {
  const params = new URLSearchParams({
    title: track.title,
    artist: track.artist,
    duration: String(track.duration || 0),
  });
  return getJson<LyricsPayload>(`/lyrics?${params.toString()}`);
}

export interface AlbumDetail {
  id: string;
  title: string;
  artist: string;
  artistId: string;
  cover: string;
  releaseDate: string;
  trackCount: number;
  tracks: Track[];
}

export interface PlaylistDetail {
  id: string;
  title: string;
  creator: string;
  description: string;
  cover: string;
  trackCount: number;
  tracks: Track[];
}

export interface ArtistDetail {
  id: string;
  name: string;
  picture: string;
  fans: number;
  topTracks: Track[];
  albums: { id: string; title: string; artist: string; cover: string; releaseDate: string }[];
}

export interface DiscoverPlaylist {
  id: string;
  title: string;
  creator: string;
  cover: string;
  trackCount: number;
}

export interface DiscoverPayload {
  artistEssentials: DiscoverPlaylist[];
  nasional: DiscoverPlaylist[];
  internasional: DiscoverPlaylist[];
  dj: DiscoverPlaylist[];
}

export async function fetchDiscover(): Promise<DiscoverPayload> {
  return getCachedJson<DiscoverPayload>("/discover", 14000);
}

export async function fetchAlbumDetail(id: string): Promise<AlbumDetail> {
  return getCachedJson<AlbumDetail>(`/album/${encodeURIComponent(id)}`, 12000);
}

export async function fetchPlaylistDetail(id: string): Promise<PlaylistDetail> {
  return getCachedJson<PlaylistDetail>(`/playlist/${encodeURIComponent(id)}`, 12000);
}

export async function fetchArtistDetail(id: string): Promise<ArtistDetail> {
  return getCachedJson<ArtistDetail>(`/artist/${encodeURIComponent(id)}`, 12000);
}

export async function clearBackendCache(): Promise<number> {
  const res = await fetch(`${API_BASE}/cache`, { method: "DELETE" });
  if (!res.ok) return 0;
  const data = (await res.json()) as { cleared: number };
  return data.cleared || 0;
}

export async function removeImageBackground(
  imageDataUrl: string,
  signal?: AbortSignal,
  timeoutMs = 45000
): Promise<string> {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${API_BASE}/remove-bg`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: imageDataUrl }),
      signal: controller.signal,
    });
    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const body = (await res.json()) as { detail?: string };
        if (body?.detail) detail = body.detail;
      } catch {
        // Ignore non-JSON error responses.
      }
      throw new Error(detail);
    }
    const data = (await res.json()) as { cutout?: string };
    if (!data.cutout) throw new Error("Server tidak mengembalikan PNG subjek.");
    return data.cutout;
  } catch (err) {
    if ((err as Error).name === "AbortError") {
      if (signal?.aborted) {
        throw new Error("Dibatalkan oleh pengguna.");
      }
      throw new Error(`Waktu pemrosesan habis (${Math.round(timeoutMs / 1000)} detik).`);
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}
