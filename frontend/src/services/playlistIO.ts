import { Playlist, Track } from "../types/music";
import { searchTracks } from "./api";

export function exportPlaylistAsJson(playlist: Playlist): void {
  const payload = {
    name: playlist.name,
    description: playlist.description || "",
    exportedAt: new Date().toISOString(),
    app: "Melodra",
    tracks: playlist.tracks,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  triggerDownload(blob, `${safeFilename(playlist.name)}.json`);
}

export function exportPlaylistAsCsv(playlist: Playlist): void {
  const escape = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = ["Track Name", "Artist Name(s)", "Album Name", "Duration (s)"].join(",");
  const rows = playlist.tracks.map((t) =>
    [escape(t.title), escape(t.artist), escape(t.album || ""), escape(t.duration || 0)].join(",")
  );
  const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
  triggerDownload(blob, `${safeFilename(playlist.name)}.csv`);
}

function safeFilename(name: string): string {
  return (name || "melodra-playlist")
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "melodra-playlist";
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

export interface ParsedImportResult {
  name: string;
  description: string;
  directTracks: Track[];
  queries: { title: string; artist: string }[];
}

export function parsePlaylistImportText(rawText: string, fallbackName = "Imported Playlist"): ParsedImportResult {
  const text = rawText.trim();
  if (!text) return { name: fallbackName, description: "", directTracks: [], queries: [] };

  // 1. JSON format (Melodra export or generic track array)
  if (text.startsWith("{") || text.startsWith("[")) {
    try {
      const parsed = JSON.parse(text) as
        | { name?: string; description?: string; tracks?: Partial<Track>[] }
        | Partial<Track>[];
      const list = Array.isArray(parsed) ? parsed : parsed.tracks || [];
      const directTracks: Track[] = [];
      const queries: { title: string; artist: string }[] = [];
      list.forEach((item) => {
        if (item?.id && item?.title && item?.artist && item?.cover) {
          directTracks.push({
            id: String(item.id),
            title: String(item.title),
            artist: String(item.artist),
            artistId: item.artistId,
            album: String(item.album || "Single"),
            albumId: item.albumId,
            cover: String(item.cover),
            duration: Number(item.duration || 0),
            genre: String(item.genre || "Pop"),
          });
        } else if (item?.title) {
          queries.push({ title: String(item.title), artist: String(item.artist || "") });
        }
      });
      return {
        name: (!Array.isArray(parsed) && parsed.name) || fallbackName,
        description: (!Array.isArray(parsed) && parsed.description) || "",
        directTracks,
        queries,
      };
    } catch {
      // Fall through to CSV/plain-text parsing.
    }
  }

  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return { name: fallbackName, description: "", directTracks: [], queries: [] };

  // 2. CSV format (Spotify Exportify / TuneMyMusic / Melodra CSV)
  const firstCols = parseCsvLine(lines[0]).map((c) => c.toLowerCase());
  const titleIdx = firstCols.findIndex((c) => c.includes("track name") || c === "title" || c === "name" || c === "judul");
  const artistIdx = firstCols.findIndex((c) => c.includes("artist") || c === "artis");
  if (titleIdx !== -1) {
    const queries: { title: string; artist: string }[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      const title = (cols[titleIdx] || "").trim();
      const artist = artistIdx !== -1 ? (cols[artistIdx] || "").split(";")[0].split(",")[0].trim() : "";
      if (title) queries.push({ title, artist });
    }
    return { name: fallbackName, description: "Imported from CSV", directTracks: [], queries };
  }

  // 3. Plain text list ("Judul - Artis" per baris)
  const queries: { title: string; artist: string }[] = lines.map((line) => {
    const clean = line.replace(/^\d+[.)]\s*/, "");
    const parts = clean.split(/\s+[-–—]\s+/);
    if (parts.length >= 2) {
      return { title: parts[0].trim(), artist: parts.slice(1).join(" - ").trim() };
    }
    return { title: clean.trim(), artist: "" };
  });

  return { name: fallbackName, description: "Imported from text list", directTracks: [], queries };
}

export async function resolveImportedTracks(
  parsed: ParsedImportResult,
  maxLookups = 25,
  onProgress?: (done: number, total: number) => void
): Promise<Track[]> {
  const out: Track[] = [...parsed.directTracks];
  const seen = new Set(out.map((t) => t.id));
  const slice = parsed.queries.slice(0, maxLookups);

  for (let i = 0; i < slice.length; i++) {
    const q = slice[i];
    const queryStr = `${q.title} ${q.artist}`.trim();
    try {
      const results = await searchTracks(queryStr, 3);
      const match = results[0];
      if (match && !seen.has(match.id)) {
        seen.add(match.id);
        out.push(match);
      }
    } catch {
      // Skip unresolved rows gracefully.
    }
    onProgress?.(i + 1, slice.length);
  }

  return out;
}
