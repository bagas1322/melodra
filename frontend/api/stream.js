/**
 * Vercel Serverless Function: /api/stream
 * CORS-friendly HTTP audio proxy with Range header support (206 Partial Content)
 * and server-side Promise.any() race across Piped / Invidious instances.
 *
 * Usage:
 *   GET /api/stream?v=<youtubeVideoId>
 *   GET /api/stream?url=<encodedAudioStreamUrl>
 */

const PIPED_INSTANCES = [
  "https://pipedapi.kavin.rocks",
  "https://pipedapi.adminforge.de",
  "https://api.piped.private.coffee",
  "https://pipedapi.smnz.de",
];

const INVIDIOUS_INSTANCES = [
  "https://inv.nadeko.net",
  "https://invidious.nerdvpn.de",
  "https://invidious.jing.rocks",
];

const RACE_TIMEOUT_MS = 3500;

function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Range, Content-Type");
  res.setHeader(
    "Access-Control-Expose-Headers",
    "Content-Length, Content-Range, Accept-Ranges, Content-Type"
  );
}

async function fetchJsonWithTimeout(url, timeoutMs = RACE_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "Melodra-StreamProxy/1.0" },
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}

function pickBestAudioStream(streams) {
  if (!Array.isArray(streams) || streams.length === 0) return null;
  const audioOnly = streams.filter((s) => {
    const mime = String(s.mimeType || s.type || "").toLowerCase();
    return s.url && (mime.includes("audio/mp4") || mime.includes("audio/webm") || mime.includes("audio/"));
  });
  if (audioOnly.length === 0) return null;
  // Prefer audio/mp4 (broadest Safari/iOS/MediaRecorder support), then highest bitrate
  audioOnly.sort((a, b) => {
    const am = String(a.mimeType || a.type || "").toLowerCase().includes("mp4") ? 1 : 0;
    const bm = String(b.mimeType || b.type || "").toLowerCase().includes("mp4") ? 1 : 0;
    if (am !== bm) return bm - am;
    return Number(b.bitrate || 0) - Number(a.bitrate || 0);
  });
  return audioOnly[0].url || null;
}

async function resolveVideoIdServerSide(videoId) {
  const tasks = [
    ...PIPED_INSTANCES.map(async (base) => {
      const data = await fetchJsonWithTimeout(`${base}/streams/${encodeURIComponent(videoId)}`);
      const url = pickBestAudioStream(data?.audioStreams);
      if (!url) throw new Error("No audioStreams");
      return url;
    }),
    ...INVIDIOUS_INSTANCES.map(async (base) => {
      const data = await fetchJsonWithTimeout(`${base}/api/v1/videos/${encodeURIComponent(videoId)}`);
      const url = pickBestAudioStream(data?.adaptiveFormats);
      if (!url) throw new Error("No adaptiveFormats");
      return url;
    }),
  ];
  return Promise.any(tasks);
}

export default async function handler(req, res) {
  setCorsHeaders(res);

  if (req.method === "OPTIONS") {
    res.status(200).end();
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const rawVideoId = typeof req.query?.v === "string" ? req.query.v.trim() : "";
  const rawUrl = typeof req.query?.url === "string" ? req.query.url.trim() : "";

  let targetUrl = "";
  try {
    if (rawUrl) {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        res.status(400).json({ error: "Invalid url protocol" });
        return;
      }
      targetUrl = parsed.toString();
    } else if (rawVideoId) {
      if (!/^[a-zA-Z0-9_-]{11}$/.test(rawVideoId)) {
        res.status(400).json({ error: "Invalid videoId" });
        return;
      }
      targetUrl = await resolveVideoIdServerSide(rawVideoId);
    } else {
      res.status(400).json({ error: "Provide ?v=<videoId> or ?url=<encodedAudioUrl>" });
      return;
    }
  } catch {
    res.status(502).json({ error: "Stream unavailable" });
    return;
  }

  try {
    const upstreamHeaders = {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    };
    if (req.headers.range) {
      upstreamHeaders.Range = req.headers.range;
    }

    const upstream = await fetch(targetUrl, {
      method: req.method === "HEAD" ? "HEAD" : "GET",
      headers: upstreamHeaders,
      redirect: "follow",
    });

    if (!upstream.ok && upstream.status !== 206) {
      res.status(502).json({ error: `Upstream returned ${upstream.status}` });
      return;
    }

    res.status(upstream.status === 206 ? 206 : 200);
    const contentType = upstream.headers.get("content-type") || "audio/mp4";
    const contentLength = upstream.headers.get("content-length");
    const contentRange = upstream.headers.get("content-range");
    const acceptRanges = upstream.headers.get("accept-ranges") || "bytes";

    res.setHeader("Content-Type", contentType);
    res.setHeader("Accept-Ranges", acceptRanges);
    if (contentLength) res.setHeader("Content-Length", contentLength);
    if (contentRange) res.setHeader("Content-Range", contentRange);
    res.setHeader("Cache-Control", "public, max-age=600");

    if (req.method === "HEAD" || !upstream.body) {
      res.end();
      return;
    }

    const reader = upstream.body.getReader();
    req.on("close", () => {
      try {
        void reader.cancel();
      } catch {
        // ignore
      }
    });

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) res.write(Buffer.from(value));
    }
    res.end();
  } catch {
    if (!res.headersSent) {
      res.status(502).json({ error: "Stream unavailable" });
    } else {
      res.end();
    }
  }
}
