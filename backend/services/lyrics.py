import re
from typing import Any

import httpx

from cache import TTLCache, make_key

_lyrics_cache: TTLCache[dict[str, Any]] = TTLCache(default_ttl=86400, max_size=300)

LRCLIB_BASE = "https://lrclib.net/api"
_LRC_LINE_RE = re.compile(r"^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$")


def parse_lrc(lrc_text: str) -> list[dict[str, Any]]:
    lines: list[dict[str, Any]] = []
    for raw_line in lrc_text.splitlines():
        match = _LRC_LINE_RE.match(raw_line.strip())
        if not match:
            continue
        minutes = int(match.group(1))
        seconds = int(match.group(2))
        fraction = match.group(3) or "0"
        millis = int(fraction.ljust(3, "0")[:3])
        timestamp = minutes * 60 + seconds + millis / 1000.0
        text = match.group(4).strip()
        lines.append({"time": round(timestamp, 3), "text": text})
    return lines


async def fetch_lyrics(title: str, artist: str, duration: int = 0) -> dict[str, Any]:
    key = make_key("lyrics", artist, title)
    cached = _lyrics_cache.get(key)
    if cached is not None:
        return cached

    headers = {"User-Agent": "Melodra/1.0 (local music web app)"}
    params: dict[str, Any] = {"track_name": title, "artist_name": artist}
    if duration > 0:
        params["duration"] = duration

    async with httpx.AsyncClient(timeout=10.0, headers=headers) as client:
        data: dict[str, Any] | None = None
        try:
            resp = await client.get(f"{LRCLIB_BASE}/get", params=params)
            if resp.status_code == 200:
                data = resp.json()
        except httpx.HTTPError:
            data = None

        if not data:
            try:
                search_resp = await client.get(
                    f"{LRCLIB_BASE}/search",
                    params={"q": f"{artist} {title}".strip()},
                )
                if search_resp.status_code == 200:
                    results = search_resp.json() or []
                    if results:
                        # Prefer results that include timestamped lyrics.
                        synced = next((r for r in results if r.get("syncedLyrics")), None)
                        data = synced or results[0]
            except httpx.HTTPError:
                data = None

    if not data:
        empty = {"synced": False, "lines": [], "plain": ""}
        _lyrics_cache.set(key, empty, ttl=3600)
        return empty

    synced_raw = data.get("syncedLyrics") or ""
    plain_raw = data.get("plainLyrics") or ""
    if synced_raw:
        parsed = parse_lrc(synced_raw)
        result = {"synced": bool(parsed), "lines": parsed, "plain": plain_raw}
    else:
        plain_lines = [
            {"time": 0, "text": line.strip()}
            for line in plain_raw.splitlines()
            if line.strip()
        ]
        result = {"synced": False, "lines": plain_lines, "plain": plain_raw}

    _lyrics_cache.set(key, result)
    return result


def clear_lyrics_cache() -> int:
    return _lyrics_cache.clear()
