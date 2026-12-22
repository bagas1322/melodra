import asyncio
import base64
import logging
import os
import re
import tempfile
from typing import Any

import httpx
import yt_dlp

from cache import TTLCache, make_key

logger = logging.getLogger("melodra.audio")

_stream_cache: TTLCache[dict[str, Any]] = TTLCache(default_ttl=2700, max_size=240)
_video_cache: TTLCache[dict[str, Any]] = TTLCache(default_ttl=2700, max_size=120)
_by_id_cache: TTLCache[dict[str, Any]] = TTLCache(default_ttl=3600, max_size=400)
_inflight: dict[str, asyncio.Task[dict[str, Any] | None]] = {}

QUALITY_FORMAT_MAP: dict[str, str] = {
    "data_saver": "worstaudio[ext=webm]/worstaudio[ext=m4a]/bestaudio[abr<=64]/bestaudio/best",
    "youtube": "bestaudio[ext=webm][abr<=160]/bestaudio[ext=webm]/bestaudio[ext=m4a]/bestaudio/best",
    "standard": "bestaudio[ext=webm][abr<=160]/bestaudio[ext=webm]/bestaudio[ext=m4a]/bestaudio/best",
    "cd": "bestaudio[ext=webm]/bestaudio[ext=m4a]/bestaudio/best",
    "hi_res": "bestaudio[ext=webm]/bestaudio[ext=m4a]/bestaudio/best",
    "atmos": "bestaudio[ext=webm]/bestaudio[ext=m4a]/bestaudio/best",
    "high": "bestaudio[ext=webm]/bestaudio[ext=m4a]/bestaudio/best",
    "m4a": "bestaudio[ext=m4a][protocol^=http]/bestaudio[acodec^=mp4a][protocol^=http]/bestaudio[ext=m4a]/best[ext=mp4]/best",
    "mp4": "best[ext=mp4]/best",
}


_resolved_cookies_path: str | None = None


def _get_cookies_file() -> str | None:
    global _resolved_cookies_path
    cookies_file = (os.getenv("YTDLP_COOKIES_FILE") or "").strip()
    if cookies_file and os.path.exists(cookies_file):
        return cookies_file

    raw_b64 = (os.getenv("YTDLP_COOKIES_B64") or "").strip()
    raw_text = (os.getenv("YTDLP_COOKIES") or "").strip()
    if not raw_b64 and not raw_text:
        return None

    try:
        content = base64.b64decode(raw_b64).decode("utf-8") if raw_b64 else raw_text
        target = os.path.join(tempfile.gettempdir(), "melodra_yt_cookies.txt")
        # Always restore full cookie content if missing or shrunk by yt-dlp writes.
        if not os.path.exists(target) or os.path.getsize(target) < max(1, len(content) // 2):
            with open(target, "w", encoding="utf-8") as fh:
                fh.write(content)
        _resolved_cookies_path = target
        return target
    except Exception as exc:
        logger.warning("Failed to materialize yt-dlp cookies from env: %s", exc)
        return None


_BAD_TITLE_WORDS = (
    "1 hour",
    "10 hour",
    "loop",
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
    "tutorial",
    "instrumental",
)


_NOISE_RE = re.compile(
    r"\s*[\(\[](?:official(?:\s+(?:music\s+)?video|\s+audio|\s+lyric(?:\s+video)?)|lyrics?|audio|mv|hd|hq|4k|remaster(?:ed)?|acoustic|explicit|clean|radio\s+edit|version|feat\.?[^)\]]*|ft\.?[^)\]]*)[\)\]]",
    re.IGNORECASE,
)
_NON_ALNUM_RE = re.compile(r"[^a-z0-9\s]+")
_STOP_WORDS = {"the", "a", "an", "and", "of", "in", "on", "to", "for", "feat", "ft", "x", "vs", "official", "audio", "lyric", "lyrics", "video", "mv"}


def _clean_match_text(raw: str) -> str:
    text = _NOISE_RE.sub(" ", raw or "").lower()
    text = _NON_ALNUM_RE.sub(" ", text)
    return " ".join(text.split())


def _match_keywords(raw: str) -> set[str]:
    return {w for w in _clean_match_text(raw).split() if len(w) > 1 and w not in _STOP_WORDS}


def _score_candidate(
    entry: dict[str, Any],
    expected_title: str,
    expected_duration: int,
    expected_artist: str = "",
) -> float:
    raw_title = str(entry.get("title") or "")
    raw_channel = str(entry.get("uploader") or entry.get("channel") or "")
    title = raw_title.lower()
    channel = raw_channel.lower()
    exp_lower = _clean_match_text(expected_title)
    dur = int(entry.get("duration") or 0)
    score = 0.0

    # Strict title keyword overlap so unrelated songs (e.g. wrong match for "Mabuw Dhuwur") are rejected.
    exp_title_kw = _match_keywords(expected_title)
    cand_title_kw = _match_keywords(raw_title)
    if exp_title_kw:
        overlap = len(exp_title_kw & cand_title_kw) / len(exp_title_kw)
        if overlap < 0.5:
            score -= 220.0
        else:
            score += overlap * 120.0
    if exp_lower and exp_lower in _clean_match_text(raw_title):
        score += 45.0

    # Artist validation across video title + channel name.
    if expected_artist:
        exp_artist_kw = _match_keywords(expected_artist)
        cand_combined_kw = _match_keywords(f"{raw_title} {raw_channel}")
        if exp_artist_kw:
            artist_overlap = len(exp_artist_kw & cand_combined_kw) / len(exp_artist_kw)
            if artist_overlap >= 0.5:
                score += artist_overlap * 75.0
            else:
                score -= 90.0

    # Strongly prioritize genuine Topic / VEVO / Artist uploads over random bait re-uploaders
    channel_norm = _clean_match_text(raw_channel)
    artist_norm = _clean_match_text(expected_artist)
    is_topic = channel.endswith("- topic") or channel.endswith("topic") or " - topic" in channel
    is_vevo = "vevo" in channel
    is_exact_artist_channel = bool(artist_norm) and (
        channel_norm == artist_norm or channel_norm.startswith(f"{artist_norm} ")
    )
    if is_topic or is_vevo or is_exact_artist_channel:
        score += 220.0
    elif channel_norm and artist_norm:
        score -= 110.0

    # Penalize compilations/loops/slowed/karaoke unless the requested song title contains them.
    for word in _BAD_TITLE_WORDS:
        if word in title and word not in exp_lower:
            score -= 90.0
    if "official audio" in title or "official lyric" in title:
        score += 22.0 if (is_topic or is_vevo or is_exact_artist_channel) else -25.0
    if "live" in title and "live" not in exp_lower:
        score -= 40.0
    if "cover" in title and "cover" not in exp_lower:
        score -= 40.0

    # Strict duration validation (±10s target tolerance).
    if expected_duration > 30 and dur > 0:
        diff = abs(dur - expected_duration)
        if diff <= 10:
            score += 95.0
        elif diff <= 18:
            score += 25.0
        else:
            score -= min(220.0, 60.0 + diff * 1.4)
        if dur > expected_duration + 25:
            score -= 140.0
        if dur > expected_duration * 1.3 + 20:
            score -= 220.0
    elif dur > 0:
        if dur > 420:
            score -= 200.0
        elif dur > 325:
            score -= 120.0
        elif 120 <= dur <= 300:
            score += 20.0

    return score


def _pick_best_video_url(
    query: str,
    expected_title: str,
    expected_duration: int,
    cookies_file: str | None,
    expected_artist: str = "",
) -> str | None:
    flat_opts: dict[str, Any] = {
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "extract_flat": True,
        "skip_download": True,
        "socket_timeout": 8,
        "cachedir": False,
        "nocheckcertificate": True,
    }
    if cookies_file:
        flat_opts["cookiefile"] = cookies_file
    try:
        with yt_dlp.YoutubeDL(flat_opts) as ydl:
            info = ydl.extract_info(f"ytsearch8:{query}", download=False)
            entries = (info or {}).get("entries") or []
            valid_entries = [e for e in entries if e and (e.get("id") or e.get("url"))]
            # Hard duration tolerance filter (<= 12s strict, <= 20s relaxed) so >5min videos never slip through
            if expected_duration > 30:
                strict = [
                    e for e in valid_entries
                    if int(e.get("duration") or 0) > 0
                    and abs(int(e.get("duration") or 0) - expected_duration) <= 12
                ]
                if strict:
                    valid_entries = strict
                else:
                    relaxed = [
                        e for e in valid_entries
                        if int(e.get("duration") or 0) > 0
                        and abs(int(e.get("duration") or 0) - expected_duration) <= 20
                    ]
                    valid_entries = relaxed
            else:
                valid_entries = [
                    e for e in valid_entries
                    if int(e.get("duration") or 0) == 0 or int(e.get("duration") or 0) <= 360
                ]

            if not valid_entries:
                return None

            ranked = sorted(
                [
                    (e, _score_candidate(e, expected_title, expected_duration, expected_artist))
                    for e in valid_entries
                ],
                key=lambda pair: pair[1],
                reverse=True,
            )
            if ranked and ranked[0][1] > -60.0:
                best = ranked[0][0]
                vid = str(best.get("id") or "")
                if vid and len(vid) == 11:
                    return f"https://www.youtube.com/watch?v={vid}"
                return str(best.get("url") or "")
    except Exception as exc:
        logger.warning("yt-dlp flat candidate search failed for %r: %s", query, exc)
    return None


def _extract_audio_sync(
    query: str,
    quality: str = "standard",
    expected_title: str = "",
    expected_duration: int = 0,
    expected_artist: str = "",
) -> dict[str, Any] | None:
    fmt = QUALITY_FORMAT_MAP.get(quality, QUALITY_FORMAT_MAP["standard"])
    cookies_file = _get_cookies_file()
    target_url = _pick_best_video_url(query, expected_title, expected_duration, cookies_file, expected_artist)
    if not target_url:
        return None
    base_opts: dict[str, Any] = {
        "format": fmt,
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "skip_download": True,
        "extract_flat": False,
        "default_search": "ytsearch1",
        "socket_timeout": 10,
        "retries": 1,
        "cachedir": False,
        "nocheckcertificate": True,
    }
    proxy_url = (os.getenv("YTDLP_PROXY") or "").strip()
    if proxy_url:
        base_opts["proxy"] = proxy_url

    # Fail fast & keep profile count minimal so buffering never stalls for 15s on repeated bot checks.
    profiles: list[dict[str, Any]] = []
    safe_fmt = "bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio/best[ext=mp4][height<=360]/worst[ext=mp4]/best"
    if cookies_file:
        profiles.append({**base_opts, "cookiefile": cookies_file, "format": fmt})
        profiles.append(
            {
                **base_opts,
                "cookiefile": cookies_file,
                "extractor_args": {"youtube": {"player_client": ["mweb", "web_safari"]}},
                "format": safe_fmt,
            }
        )
    profiles.append(
        {
            **base_opts,
            "extractor_args": {"youtube": {"player_client": ["android_vr"]}},
            "format": safe_fmt,
        }
    )
    if not cookies_file:
        profiles.insert(0, base_opts)

    last_exc: Exception | None = None
    for opts in profiles:
        try:
            with yt_dlp.YoutubeDL(opts) as ydl:
                info = ydl.extract_info(target_url, download=False)
                if not info:
                    continue
                entries = info.get("entries")
                entry = entries[0] if entries else info
                if not entry or not entry.get("url"):
                    continue
                ext = str(entry.get("ext") or "webm")
                mime = "audio/webm" if ext == "webm" else ("video/mp4" if quality == "mp4" else "audio/mp4")
                item_id = str(entry.get("id", ""))
                result = {
                    "id": item_id,
                    "cacheKey": f"{item_id}_{quality}",
                    "title": entry.get("title", ""),
                    "channel": entry.get("uploader") or entry.get("channel") or "",
                    "duration": entry.get("duration") or 0,
                    "url": entry.get("url"),
                    "ext": ext,
                    "mime": mime,
                    "abr": entry.get("abr") or 0,
                    "http_headers": entry.get("http_headers") or {},
                    "thumbnail": entry.get("thumbnail") or "",
                    "webpage_url": entry.get("webpage_url") or "",
                    "quality": quality,
                }
                if item_id:
                    _by_id_cache.set(result["cacheKey"], result)
                return result
        except Exception as exc:
            last_exc = exc
            global _last_ytdlp_error
            _last_ytdlp_error = str(exc)[:400]
            logger.warning("yt-dlp profile failed for %r (%s): %s", query, quality, exc)

    if last_exc:
        raise RuntimeError(f"yt-dlp extraction failed: {last_exc}") from last_exc
    return None


def _extract_muted_video_sync(query: str) -> dict[str, Any] | None:
    opts: dict[str, Any] = {
        "format": "bestvideo[ext=mp4][height<=720]/best[ext=mp4][height<=720]/best[ext=mp4]/best",
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "skip_download": True,
        "default_search": "ytsearch1",
        "socket_timeout": 10,
        "retries": 1,
        "cachedir": False,
        "nocheckcertificate": True,
    }
    try:
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(f"ytsearch1:{query}", download=False)
            if not info:
                return None
            entries = info.get("entries")
            entry = entries[0] if entries else info
            if not entry or not entry.get("url"):
                return None
            return {
                "id": str(entry.get("id", "")),
                "videoId": str(entry.get("id", "")),
                "title": entry.get("title", ""),
                "duration": entry.get("duration") or 0,
                "url": entry.get("url"),
                "ext": entry.get("ext", "mp4"),
                "http_headers": entry.get("http_headers") or {},
                "thumbnail": entry.get("thumbnail") or "",
                "webpage_url": entry.get("webpage_url") or "",
            }
    except Exception as exc:
        logger.warning("yt-dlp muted video extraction failed for %r: %s", query, exc)
        raise RuntimeError(f"yt-dlp video extraction failed: {exc}") from exc


async def _fallback_audius(title: str, artist: str, expected_duration: int = 0) -> dict[str, Any] | None:
    query = f"{artist} {title}".strip()
    if not query:
        return None
    title_words = [w for w in title.lower().split() if len(w) > 2]
    async with httpx.AsyncClient(timeout=6.0) as client:
        try:
            resp = await client.get(
                "https://discoveryprovider.audius.co/v1/tracks/search",
                params={"query": query, "app_name": "Melodra", "limit": 5},
            )
            if resp.status_code != 200:
                return None
            items = resp.json().get("data") or []
            for item in items:
                if not item.get("is_streamable") or item.get("is_delete"):
                    continue
                item_id = str(item.get("id") or "")
                item_title = str(item.get("title") or "")
                dur = int(item.get("duration") or 0)
                if not item_id or dur <= 35:
                    continue
                if title_words and not any(w in item_title.lower() for w in title_words):
                    continue
                if expected_duration > 30 and abs(dur - expected_duration) > 20:
                    continue
                if expected_duration <= 0 and dur > 360:
                    continue
                stream_url = f"https://discoveryprovider.audius.co/v1/tracks/{item_id}/stream?app_name=Melodra"
                cache_key = f"aud_{item_id}"
                entry = {
                    "id": item_id,
                    "cacheKey": cache_key,
                    "title": item_title or title,
                    "channel": str((item.get("user") or {}).get("name") or artist),
                    "duration": dur,
                    "url": stream_url,
                    "ext": "mp3",
                    "mime": "audio/mpeg",
                    "abr": 128,
                    "http_headers": {},
                    "thumbnail": "",
                    "webpage_url": "",
                    "isPreview": False,
                    "trackTitle": title,
                    "trackArtist": artist,
                    "quality": "standard",
                }
                _by_id_cache.set(cache_key, entry)
                return entry
        except httpx.HTTPError:
            pass
    return None


async def _fallback_preview(title: str, artist: str) -> dict[str, Any] | None:
    query = f"{artist} {title}".strip()
    async with httpx.AsyncClient(timeout=8.0) as client:
        try:
            resp = await client.get(
                "https://itunes.apple.com/search",
                params={"term": query, "media": "music", "entity": "song", "limit": 1},
            )
            if resp.status_code == 200:
                results = resp.json().get("results") or []
                if results and results[0].get("previewUrl"):
                    item = results[0]
                    preview_url = str(item["previewUrl"])
                    cache_key = f"prev_{item.get('trackId', 'it')}"
                    entry = {
                        "id": str(item.get("trackId", "")),
                        "cacheKey": cache_key,
                        "title": item.get("trackName") or title,
                        "channel": item.get("artistName") or artist,
                        "duration": 30,
                        "url": preview_url,
                        "ext": "m4a",
                        "mime": "audio/mp4",
                        "abr": 128,
                        "http_headers": {},
                        "thumbnail": "",
                        "webpage_url": "",
                        "isPreview": True,
                    }
                    _by_id_cache.set(cache_key, entry)
                    return entry
        except httpx.HTTPError:
            pass
    return None


async def resolve_audio_stream(
    title: str,
    artist: str,
    quality: str = "standard",
    fresh: bool = False,
    expected_duration: int = 0,
) -> dict[str, Any] | None:
    if quality == "preview":
        return await _fallback_preview(title, artist)

    key = make_key("audio_v5", artist, title, quality, str(expected_duration // 10 if expected_duration else 0))
    if not fresh:
        cached = _stream_cache.get(key)
        if cached:
            return cached
        existing = _inflight.get(key)
        if existing and not existing.done():
            return await asyncio.shield(existing)

    async def _run() -> dict[str, Any] | None:
        clean_title = _NOISE_RE.sub(" ", title or "").strip() or title.strip()
        clean_artist = _NOISE_RE.sub(" ", artist or "").strip() or artist.strip()
        candidates = [
            f'"{clean_title}" {clean_artist} official audio'.strip(),
            f'"{clean_title}" {clean_artist}'.strip(),
        ]
        for query in candidates:
            try:
                result = await asyncio.to_thread(
                    _extract_audio_sync,
                    query,
                    quality,
                    clean_title,
                    expected_duration,
                    clean_artist,
                )
                if result:
                    result["isPreview"] = False
                    result["trackTitle"] = title
                    result["trackArtist"] = artist
                    result["quality"] = quality
                    _stream_cache.set(key, result)
                    if result.get("cacheKey"):
                        _by_id_cache.set(result["cacheKey"], result)
                    return result
            except RuntimeError as exc:
                msg = str(exc).lower()
                logger.warning("Audio fallback failed for query %r: %s", query, exc)
                if "sign in to confirm" in msg or "not a bot" in msg:
                    break

        # Try Audius full-track stream; never silently fall back to a 30s preview clip.
        audius = await _fallback_audius(title, artist, expected_duration)
        if audius:
            _stream_cache.set(key, audius)
            return audius

        return None

    task = asyncio.create_task(_run())
    if not fresh:
        _inflight[key] = task
    try:
        return await task
    finally:
        if not fresh and _inflight.get(key) is task:
            _inflight.pop(key, None)


async def resolve_video_stream(title: str, artist: str) -> dict[str, Any] | None:
    key = make_key("video_mp4_v2", artist, title)
    cached = _video_cache.get(key)
    if cached:
        return cached
    query = f"{artist} {title} official music video".strip()
    result = await asyncio.to_thread(_extract_muted_video_sync, query)
    if not result:
        result = await asyncio.to_thread(_extract_muted_video_sync, f"{artist} {title} visualizer".strip())
    if result:
        _video_cache.set(key, result)
    return result


def get_cached_stream_by_key(cache_key: str) -> dict[str, Any] | None:
    return _by_id_cache.get(cache_key)


def get_cached_headers(stream_url: str) -> dict[str, str]:
    for cache in (_stream_cache, _video_cache, _by_id_cache):
        for _, entry in getattr(cache, "_store", {}).values():
            if entry.get("url") == stream_url:
                headers = entry.get("http_headers") or {}
                return {str(k): str(v) for k, v in headers.items()}
    return {}


_last_ytdlp_error: str = ""


def get_audio_diagnostics() -> dict[str, Any]:
    cookies_path = _get_cookies_file()
    cookies_size = os.path.getsize(cookies_path) if cookies_path and os.path.exists(cookies_path) else 0
    has_login = False
    if cookies_path and cookies_size > 0:
        try:
            with open(cookies_path, "r", encoding="utf-8", errors="ignore") as fh:
                has_login = "LOGIN_INFO" in fh.read()
        except Exception:
            has_login = False
    return {
        "ytdlpVersion": getattr(yt_dlp.version, "__version__", "unknown"),
        "hasCookiesFileEnv": bool((os.getenv("YTDLP_COOKIES_FILE") or "").strip()),
        "hasCookiesB64Env": bool((os.getenv("YTDLP_COOKIES_B64") or "").strip()),
        "hasCookiesRawEnv": bool((os.getenv("YTDLP_COOKIES") or "").strip()),
        "cookiesLoaded": bool(cookies_path and cookies_size > 0),
        "cookiesSizeBytes": cookies_size,
        "cookieHasLoginInfo": has_login,
        "lastError": _last_ytdlp_error,
    }


def clear_audio_cache() -> int:
    return _stream_cache.clear() + _video_cache.clear() + _by_id_cache.clear()
