import re
from typing import Any

import httpx

from cache import TTLCache, make_key

_lyrics_cache: TTLCache[dict[str, Any]] = TTLCache(default_ttl=86400, max_size=300)

LRCLIB_BASE = "https://lrclib.net/api"
_LRC_LINE_RE = re.compile(r"^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$")
_NOISE_RE = re.compile(
    r"\s*[\(\[](?:official(?:\s+(?:music\s+)?video|\s+audio|\s+lyric(?:\s+video)?)|lyrics?|audio|mv|hd|hq|4k|remaster(?:ed)?|live|acoustic|explicit|clean|radio\s+edit|version|feat\.?[^)\]]*|ft\.?[^)\]]*)[\)\]]",
    re.IGNORECASE,
)
_NON_ALNUM_RE = re.compile(r"[^a-z0-9\s]+")
_STOP_WORDS = {"the", "a", "an", "and", "of", "in", "on", "to", "for", "feat", "ft", "x", "vs"}


def _clean_text(raw: str) -> str:
    text = _NOISE_RE.sub(" ", raw or "").lower()
    text = _NON_ALNUM_RE.sub(" ", text)
    return " ".join(text.split())


def _keywords(raw: str) -> set[str]:
    return {w for w in _clean_text(raw).split() if len(w) > 1 and w not in _STOP_WORDS}


def _token_overlap(expected: str, candidate: str) -> float:
    exp_clean = _clean_text(expected)
    cand_clean = _clean_text(candidate)
    if not exp_clean or not cand_clean:
        return 0.0
    if exp_clean == cand_clean:
        return 1.0
    if exp_clean in cand_clean or cand_clean in exp_clean:
        shorter = min(len(exp_clean), len(cand_clean))
        longer = max(len(exp_clean), len(cand_clean))
        if shorter / max(1, longer) >= 0.6:
            return 0.9
    exp_kw = _keywords(expected)
    cand_kw = _keywords(candidate)
    if not exp_kw:
        return 0.0
    matched = len(exp_kw & cand_kw)
    return matched / len(exp_kw)


def _score_lyric_candidate(item: dict[str, Any], title: str, artist: str, duration: int) -> float:
    cand_title = str(item.get("trackName") or item.get("name") or "")
    cand_artist = str(item.get("artistName") or "")
    cand_dur = float(item.get("duration") or 0)

    title_sim = _token_overlap(title, cand_title)
    artist_sim = _token_overlap(artist, cand_artist)

    # Hard rejection: title and artist must genuinely match.
    if title_sim < 0.7 or artist_sim < 0.5:
        return -1000.0

    score = title_sim * 100.0 + artist_sim * 80.0
    if duration > 20 and cand_dur > 0:
        diff = abs(cand_dur - duration)
        if diff > 10:
            return -1000.0
        score += max(0.0, 50.0 - diff * 4.0)

    if item.get("syncedLyrics"):
        score += 25.0
    elif item.get("plainLyrics"):
        score += 5.0
    else:
        return -1000.0
    return score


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
    key = make_key("lyrics_v2", artist, title, str(duration // 5 if duration else 0))
    cached = _lyrics_cache.get(key)
    if cached is not None:
        return cached

    clean_title = _NOISE_RE.sub(" ", title or "").strip() or title.strip()
    clean_artist = _NOISE_RE.sub(" ", artist or "").strip() or artist.strip()
    headers = {"User-Agent": "Melodra/1.0 (local music web app)"}
    params: dict[str, Any] = {"track_name": clean_title, "artist_name": clean_artist}
    if duration > 0:
        params["duration"] = duration

    async with httpx.AsyncClient(timeout=10.0, headers=headers) as client:
        data: dict[str, Any] | None = None
        try:
            resp = await client.get(f"{LRCLIB_BASE}/get", params=params)
            if resp.status_code == 200:
                candidate = resp.json()
                if _score_lyric_candidate(candidate, clean_title, clean_artist, duration) >= 110.0:
                    data = candidate
        except httpx.HTTPError:
            data = None

        if not data:
            try:
                search_resp = await client.get(
                    f"{LRCLIB_BASE}/search",
                    params={"q": f"{clean_title} {clean_artist}".strip()},
                )
                if search_resp.status_code == 200:
                    results = search_resp.json() or []
                    ranked = sorted(
                        (
                            (r, _score_lyric_candidate(r, clean_title, clean_artist, duration))
                            for r in results
                        ),
                        key=lambda pair: pair[1],
                        reverse=True,
                    )
                    if ranked and ranked[0][1] >= 110.0:
                        data = ranked[0][0]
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
