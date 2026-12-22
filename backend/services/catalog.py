from typing import Any

import httpx

from cache import TTLCache, make_key

_catalog_cache: TTLCache[Any] = TTLCache(default_ttl=900, max_size=200)

DEEZER_BASE = "https://api.deezer.com"
ITUNES_BASE = "https://itunes.apple.com"

GENRE_DEEZER_IDS: dict[str, int] = {
    "pop": 132,
    "indie": 85,
    "rnb": 165,
    "hip-hop": 116,
    "dj-remix": 113,
    "acoustic": 152,
}

# Fallback artist seeds if a Deezer genre chart is unavailable/empty.
GENRE_FALLBACK_ARTISTS: dict[str, list[str]] = {
    "pop": ["Tulus", "Mahalini", "Rizky Febian"],
    "indie": ["Hindia", "Sheila On 7", "Nadin Amizah"],
    "rnb": ["SZA", "Daniel Caesar", "Raisa"],
    "hip-hop": ["Kendrick Lamar", "Travis Scott", "Rich Brian"],
    "dj-remix": ["Alan Walker", "Calvin Harris", "Martin Garrix"],
    "acoustic": ["Sal Priadi", "Pamungkas", "Yura Yunita"],
}


def _normalize_deezer_track(raw: dict[str, Any], genre: str = "") -> dict[str, Any]:
    album = raw.get("album") or {}
    artist = raw.get("artist") or {}
    cover = (
        album.get("cover_xl")
        or album.get("cover_big")
        or album.get("cover_medium")
        or ""
    )
    return {
        "id": f"dz_{raw.get('id')}",
        "title": raw.get("title_short") or raw.get("title") or "Unknown Title",
        "artist": artist.get("name") or "Unknown Artist",
        "artistId": str(artist.get("id") or ""),
        "artistPicture": artist.get("picture_medium") or artist.get("picture_big") or "",
        "album": album.get("title") or "Single",
        "albumId": str(album.get("id") or ""),
        "cover": cover,
        "duration": int(raw.get("duration") or 0),
        "genre": genre or "Pop",
        "source": "deezer",
        "explicit": bool(raw.get("explicit_lyrics")),
    }


def _normalize_itunes_track(raw: dict[str, Any], genre: str = "") -> dict[str, Any]:
    artwork = str(raw.get("artworkUrl100") or "")
    hd_cover = artwork.replace("100x100bb", "600x600bb") if artwork else ""
    duration_ms = int(raw.get("trackTimeMillis") or 0)
    return {
        "id": f"it_{raw.get('trackId')}",
        "title": raw.get("trackName") or "Unknown Title",
        "artist": raw.get("artistName") or "Unknown Artist",
        "artistId": str(raw.get("artistId") or ""),
        "artistPicture": "",
        "album": raw.get("collectionName") or "Single",
        "albumId": str(raw.get("collectionId") or ""),
        "cover": hd_cover,
        "duration": max(0, duration_ms // 1000),
        "genre": genre or raw.get("primaryGenreName") or "Pop",
        "source": "itunes",
        "explicit": raw.get("trackExplicitness") == "explicit",
    }


def _group_from_tracks(tracks: list[dict[str, Any]]) -> dict[str, list[dict[str, Any]]]:
    artists_map: dict[str, dict[str, Any]] = {}
    albums_map: dict[str, dict[str, Any]] = {}

    for t in tracks:
        a_name = t.get("artist") or ""
        if a_name and a_name.lower() not in artists_map:
            artists_map[a_name.lower()] = {
                "id": t.get("artistId") or f"ar_{a_name.lower()}",
                "name": a_name,
                "picture": t.get("artistPicture") or t.get("cover") or "",
            }
        al_title = t.get("album") or ""
        if al_title and al_title.lower() not in albums_map:
            albums_map[al_title.lower()] = {
                "id": t.get("albumId") or f"al_{al_title.lower()}",
                "title": al_title,
                "artist": a_name,
                "cover": t.get("cover") or "",
            }

    return {
        "artists": list(artists_map.values())[:6],
        "albums": list(albums_map.values())[:8],
    }


async def search_catalog_grouped(query: str, limit: int = 30) -> dict[str, Any]:
    cleaned = query.strip()
    if not cleaned:
        return {"tracks": [], "artists": [], "albums": [], "playlists": []}
    # Deezer occasionally drops queries containing raw '&'; prepare a clean fallback.
    fallback_query = cleaned.replace("&", " and ").replace("  ", " ").strip()
    key = make_key("search_grouped_v4", cleaned, limit)
    cached = _catalog_cache.get(key)
    if cached is not None:
        return cached

    tracks: list[dict[str, Any]] = []
    artists: list[dict[str, Any]] = []
    albums: list[dict[str, Any]] = []
    playlists: list[dict[str, Any]] = []

    async with httpx.AsyncClient(timeout=10.0) as client:
        for attempt_q in (cleaned, fallback_query):
            if tracks:
                break
            try:
                track_resp = await client.get(f"{DEEZER_BASE}/search", params={"q": attempt_q, "limit": limit})
                if track_resp.status_code == 200:
                    items = track_resp.json().get("data") or []
                    tracks = [_normalize_deezer_track(t) for t in items]

                if not artists:
                    artist_resp = await client.get(f"{DEEZER_BASE}/search/artist", params={"q": attempt_q, "limit": 8})
                    if artist_resp.status_code == 200:
                        for a in artist_resp.json().get("data") or []:
                            artists.append(
                                {
                                    "id": str(a.get("id") or ""),
                                    "name": a.get("name") or "Unknown Artist",
                                    "picture": a.get("picture_big") or a.get("picture_medium") or "",
                                }
                            )

                if not albums:
                    album_resp = await client.get(f"{DEEZER_BASE}/search/album", params={"q": attempt_q, "limit": 10})
                    if album_resp.status_code == 200:
                        for al in album_resp.json().get("data") or []:
                            albums.append(
                                {
                                    "id": str(al.get("id") or ""),
                                    "title": al.get("title") or "Album",
                                    "artist": (al.get("artist") or {}).get("name") or "Unknown Artist",
                                    "cover": al.get("cover_big") or al.get("cover_medium") or "",
                                }
                            )

                if not playlists:
                    playlist_resp = await client.get(f"{DEEZER_BASE}/search/playlist", params={"q": attempt_q, "limit": 6})
                    if playlist_resp.status_code == 200:
                        for pl in playlist_resp.json().get("data") or []:
                            playlists.append(
                                {
                                    "id": str(pl.get("id") or ""),
                                    "title": pl.get("title") or "Playlist",
                                    "creator": (pl.get("user") or {}).get("name") or "Melodra",
                                    "cover": pl.get("picture_big") or pl.get("picture_medium") or "",
                                    "trackCount": int(pl.get("nb_tracks") or 0),
                                }
                            )
            except httpx.HTTPError:
                continue

        if not tracks:
            try:
                resp = await client.get(
                    f"{ITUNES_BASE}/search",
                    params={"term": fallback_query, "media": "music", "entity": "song", "limit": limit},
                )
                if resp.status_code == 200:
                    items = resp.json().get("results") or []
                    tracks = [_normalize_itunes_track(t) for t in items]
            except httpx.HTTPError:
                pass

    derived = _group_from_tracks(tracks)
    result = {
        "tracks": tracks,
        "artists": artists or derived["artists"],
        "albums": albums or derived["albums"],
        "playlists": playlists,
    }
    _catalog_cache.set(key, result)
    return result


async def get_album_detail(album_id: str) -> dict[str, Any] | None:
    clean_id = album_id.replace("dz_al_", "").strip()
    key = make_key("album_detail", clean_id)
    cached = _catalog_cache.get(key)
    if cached is not None:
        return cached

    async with httpx.AsyncClient(timeout=10.0) as client:
        try:
            resp = await client.get(f"{DEEZER_BASE}/album/{clean_id}")
            if resp.status_code != 200:
                return None
            data = resp.json()
            if data.get("error"):
                return None
            artist = data.get("artist") or {}
            cover = data.get("cover_xl") or data.get("cover_big") or data.get("cover_medium") or ""
            raw_tracks = (data.get("tracks") or {}).get("data") or []
            tracks = []
            for t in raw_tracks:
                tracks.append(
                    {
                        "id": f"dz_{t.get('id')}",
                        "title": t.get("title_short") or t.get("title") or "Unknown Title",
                        "artist": (t.get("artist") or {}).get("name") or artist.get("name") or "Unknown Artist",
                        "artistId": str((t.get("artist") or {}).get("id") or artist.get("id") or ""),
                        "album": data.get("title") or "Album",
                        "albumId": clean_id,
                        "cover": cover,
                        "duration": int(t.get("duration") or 0),
                        "genre": ((data.get("genres") or {}).get("data") or [{}])[0].get("name", "Pop"),
                        "source": "deezer",
                        "explicit": bool(t.get("explicit_lyrics")),
                    }
                )
            detail = {
                "id": clean_id,
                "title": data.get("title") or "Album",
                "artist": artist.get("name") or "Unknown Artist",
                "artistId": str(artist.get("id") or ""),
                "cover": cover,
                "releaseDate": data.get("release_date") or "",
                "trackCount": len(tracks),
                "tracks": tracks,
            }
            _catalog_cache.set(key, detail)
            return detail
        except httpx.HTTPError:
            return None


async def get_playlist_detail(playlist_id: str) -> dict[str, Any] | None:
    raw_id = playlist_id.strip()
    if raw_id.startswith("artist:"):
        artist_id = raw_id.replace("artist:", "", 1).strip()
        artist = await get_artist_detail(artist_id)
        if not artist:
            return None
        return {
            "id": raw_id,
            "title": f"{artist['name']} — Artist Radio",
            "creator": "YouTube Music · Official Artist",
            "description": f"Lagu terpopuler dari {artist['name']}.",
            "cover": artist.get("picture") or "",
            "trackCount": len(artist.get("topTracks") or []),
            "tracks": artist.get("topTracks") or [],
        }

    clean_id = raw_id.replace("dz_pl_", "").strip()
    key = make_key("playlist_detail", clean_id)
    cached = _catalog_cache.get(key)
    if cached is not None:
        return cached

    async with httpx.AsyncClient(timeout=10.0) as client:
        try:
            resp = await client.get(f"{DEEZER_BASE}/playlist/{clean_id}")
            if resp.status_code != 200:
                return None
            data = resp.json()
            if data.get("error"):
                return None
            raw_tracks = (data.get("tracks") or {}).get("data") or []
            tracks = [_normalize_deezer_track(t) for t in raw_tracks]
            detail = {
                "id": clean_id,
                "title": data.get("title") or "Playlist",
                "creator": (data.get("creator") or {}).get("name") or "Melodra",
                "description": data.get("description") or "",
                "cover": data.get("picture_xl") or data.get("picture_big") or data.get("picture_medium") or "",
                "trackCount": int(data.get("nb_tracks") or len(tracks)),
                "tracks": tracks,
            }
            _catalog_cache.set(key, detail)
            return detail
        except httpx.HTTPError:
            return None


async def get_artist_detail(artist_id: str) -> dict[str, Any] | None:
    clean_id = artist_id.replace("dz_ar_", "").strip()
    key = make_key("artist_detail", clean_id)
    cached = _catalog_cache.get(key)
    if cached is not None:
        return cached

    async with httpx.AsyncClient(timeout=10.0) as client:
        try:
            artist_resp = await client.get(f"{DEEZER_BASE}/artist/{clean_id}")
            if artist_resp.status_code != 200:
                return None
            a_data = artist_resp.json()
            if a_data.get("error"):
                return None

            top_resp = await client.get(f"{DEEZER_BASE}/artist/{clean_id}/top", params={"limit": 40})
            top_items = (top_resp.json().get("data") or []) if top_resp.status_code == 200 else []
            artist_name_norm = " ".join(str(a_data.get("name") or "").lower().split())

            strict_top_tracks: list[dict[str, Any]] = []
            appears_on: list[dict[str, Any]] = []
            for raw_t in top_items:
                primary_obj = raw_t.get("artist") or {}
                primary_id = str(primary_obj.get("id") or "")
                primary_name_norm = " ".join(str(primary_obj.get("name") or "").lower().split())
                norm_track = _normalize_deezer_track(raw_t)
                norm_track["_rank"] = int(raw_t.get("rank") or 0)
                if primary_id == clean_id or (artist_name_norm and primary_name_norm == artist_name_norm):
                    strict_top_tracks.append(norm_track)
                else:
                    appears_on.append(norm_track)

            # Prioritize most popular songs first
            strict_top_tracks.sort(key=lambda x: x.get("_rank", 0), reverse=True)
            appears_on.sort(key=lambda x: x.get("_rank", 0), reverse=True)
            for item in strict_top_tracks + appears_on:
                item.pop("_rank", None)
            top_tracks = strict_top_tracks[:25]

            albums_resp = await client.get(f"{DEEZER_BASE}/artist/{clean_id}/albums", params={"limit": 12})
            album_items = (albums_resp.json().get("data") or []) if albums_resp.status_code == 200 else []
            albums = [
                {
                    "id": str(al.get("id") or ""),
                    "title": al.get("title") or "Album",
                    "artist": a_data.get("name") or "",
                    "cover": al.get("cover_big") or al.get("cover_medium") or "",
                    "releaseDate": al.get("release_date") or "",
                }
                for al in album_items
            ]

            detail = {
                "id": clean_id,
                "name": a_data.get("name") or "Artist",
                "picture": a_data.get("picture_xl") or a_data.get("picture_big") or a_data.get("picture_medium") or "",
                "fans": int(a_data.get("nb_fan") or 0),
                "topTracks": top_tracks,
                "appearsOn": appears_on[:10],
                "albums": albums,
            }
            _catalog_cache.set(key, detail)
            return detail
        except httpx.HTTPError:
            return None


async def search_catalog(query: str, limit: int = 20) -> list[dict[str, Any]]:
    grouped = await search_catalog_grouped(query, limit=limit)
    return grouped["tracks"]


async def get_charts(region: str = "global", limit: int = 15) -> list[dict[str, Any]]:
    key = make_key("charts", region, limit)
    cached = _catalog_cache.get(key)
    if cached is not None:
        return cached

    async with httpx.AsyncClient(timeout=10.0) as client:
        if region == "id":
            # iTunes RSS provides a reliable Indonesia top songs chart.
            try:
                resp = await client.get(
                    f"{ITUNES_BASE}/id/rss/topsongs/limit={limit}/json"
                )
                if resp.status_code == 200:
                    entries = (resp.json().get("feed") or {}).get("entry") or []
                    tracks: list[dict[str, Any]] = []
                    for entry in entries:
                        images = entry.get("im:image") or []
                        cover = images[-1].get("label", "") if images else ""
                        if "170x170" in cover:
                            cover = cover.replace("170x170bb", "600x600bb")
                        category = (entry.get("category") or {}).get("attributes") or {}
                        track_id = ((entry.get("id") or {}).get("attributes") or {}).get("im:id", "")
                        tracks.append(
                            {
                                "id": f"it_{track_id}",
                                "title": (entry.get("im:name") or {}).get("label", "Unknown"),
                                "artist": (entry.get("im:artist") or {}).get("label", "Unknown"),
                                "artistId": "",
                                "album": ((entry.get("im:collection") or {}).get("im:name") or {}).get("label", "Single"),
                                "albumId": "",
                                "cover": cover,
                                "duration": 0,
                                "genre": category.get("label", "Pop"),
                                "source": "itunes",
                                "explicit": False,
                            }
                        )
                    if tracks:
                        _catalog_cache.set(key, tracks)
                        return tracks
            except httpx.HTTPError:
                pass

        try:
            resp = await client.get(f"{DEEZER_BASE}/chart/0/tracks", params={"limit": limit})
            if resp.status_code == 200:
                items = (resp.json().get("data") or [])
                tracks = [_normalize_deezer_track(t) for t in items]
                if tracks:
                    _catalog_cache.set(key, tracks)
                    return tracks
        except httpx.HTTPError:
            pass

    return []


async def get_genre_tracks(genre_slug: str, limit: int = 16) -> list[dict[str, Any]]:
    slug = genre_slug.lower().strip()
    label = {
        "pop": "Pop",
        "indie": "Indie",
        "rnb": "R&B",
        "hip-hop": "Hip-Hop",
        "dj-remix": "DJ/Remix",
        "acoustic": "Akustik",
    }.get(slug, genre_slug.title())

    key = make_key("genre_chart_v2", slug, limit)
    cached = _catalog_cache.get(key)
    if cached is not None:
        return cached

    tracks: list[dict[str, Any]] = []
    genre_id = GENRE_DEEZER_IDS.get(slug)
    if genre_id:
        async with httpx.AsyncClient(timeout=10.0) as client:
            try:
                resp = await client.get(
                    f"{DEEZER_BASE}/chart/{genre_id}/tracks",
                    params={"limit": min(50, limit + 6)},
                )
                if resp.status_code == 200:
                    items = resp.json().get("data") or []
                    for raw in items:
                        norm = _normalize_deezer_track(raw, genre=label)
                        if norm["duration"] == 0 or norm["duration"] <= 360:
                            tracks.append(norm)
                        if len(tracks) >= limit:
                            break
            except httpx.HTTPError:
                pass

    # Fallback to real artist top tracks instead of literal phrase search (avoids karaoke/compilation spam).
    if len(tracks) < 4:
        seen = {t["id"] for t in tracks}
        seeds = GENRE_FALLBACK_ARTISTS.get(slug, [genre_slug])
        for artist_name in seeds:
            found = await search_catalog(artist_name, limit=6)
            for t in found:
                if t["id"] in seen:
                    continue
                if t.get("duration", 0) > 360:
                    continue
                t["genre"] = label
                seen.add(t["id"])
                tracks.append(t)
                if len(tracks) >= limit:
                    break
            if len(tracks) >= limit:
                break

    if tracks:
        _catalog_cache.set(key, tracks)
    return tracks


async def _search_playlists(client: httpx.AsyncClient, query: str, limit: int = 8) -> list[dict[str, Any]]:
    try:
        resp = await client.get(f"{DEEZER_BASE}/search/playlist", params={"q": query, "limit": limit})
        if resp.status_code != 200:
            return []
        out: list[dict[str, Any]] = []
        for pl in resp.json().get("data") or []:
            nb = int(pl.get("nb_tracks") or 0)
            cover = pl.get("picture_xl") or pl.get("picture_big") or pl.get("picture_medium") or ""
            if nb < 5 or not cover:
                continue
            out.append(
                {
                    "id": str(pl.get("id") or ""),
                    "title": pl.get("title") or "Playlist",
                    "creator": (pl.get("user") or {}).get("name") or "Melodra",
                    "cover": cover,
                    "trackCount": nb,
                }
            )
        return out
    except httpx.HTTPError:
        return []


def _dedupe_playlists(items: list[dict[str, Any]], limit: int) -> list[dict[str, Any]]:
    seen_ids: set[str] = set()
    seen_titles: set[str] = set()
    out: list[dict[str, Any]] = []
    for pl in items:
        pid = pl.get("id") or ""
        norm_title = " ".join(str(pl.get("title") or "").lower().split())
        if not pid or pid in seen_ids or (norm_title and norm_title in seen_titles):
            continue
        seen_ids.add(pid)
        if norm_title:
            seen_titles.add(norm_title)
        out.append(pl)
        if len(out) >= limit:
            break
    return out


async def _fetch_official_artist_playlist(
    client: httpx.AsyncClient, artist_name: str
) -> dict[str, Any] | None:
    try:
        resp = await client.get(
            f"{DEEZER_BASE}/search/artist",
            params={"q": artist_name, "limit": 3},
        )
        if resp.status_code != 200:
            return None
        items = resp.json().get("data") or []
        if not items:
            return None
        # Prefer exact case-insensitive match
        target = artist_name.strip().lower()
        chosen = next(
            (a for a in items if str(a.get("name") or "").strip().lower() == target),
            items[0],
        )
        aid = str(chosen.get("id") or "")
        cover = chosen.get("picture_xl") or chosen.get("picture_big") or chosen.get("picture_medium") or ""
        name = chosen.get("name") or artist_name
        if not aid or not cover:
            return None
        return {
            "id": f"artist:{aid}",
            "title": f"{name} — Artist Radio",
            "creator": "YouTube Music · Official Artist",
            "cover": cover,
            "trackCount": 25,
        }
    except httpx.HTTPError:
        return None


async def get_discover_playlists() -> dict[str, Any]:
    import asyncio

    key = make_key("discover_playlists_v2")
    cached = _catalog_cache.get(key)
    if cached is not None:
        return cached

    official_artists = [
        "Sheila On 7",
        "Tulus",
        "Hindia",
        "Dewa 19",
        "Bernadya",
        "NIKI",
        "The Weeknd",
        "Billie Eilish",
        "Bruno Mars",
        "SZA",
        "Sabrina Carpenter",
        "Laufey",
    ]

    async with httpx.AsyncClient(timeout=10.0) as client:
        artist_results, nasional_a, nasional_b, intl_a, intl_b, dj_a, dj_b = await asyncio.gather(
            asyncio.gather(*[_fetch_official_artist_playlist(client, name) for name in official_artists]),
            _search_playlists(client, "Hits Indonesia", 10),
            _search_playlists(client, "Lagu Indonesia Populer", 10),
            _search_playlists(client, "Today Top Hits", 10),
            _search_playlists(client, "Global Pop Hits", 10),
            _search_playlists(client, "DJ Remix Viral", 10),
            _search_playlists(client, "EDM Club Party", 10),
        )

    artist_essentials = [a for a in artist_results if a is not None]
    nasional = _dedupe_playlists(nasional_a + nasional_b, 12)
    internasional = _dedupe_playlists(intl_a + intl_b, 12)
    dj = _dedupe_playlists(dj_a + dj_b, 12)

    payload = {
        "artistEssentials": artist_essentials,
        "nasional": nasional,
        "internasional": internasional,
        "dj": dj,
    }
    if any(payload.values()):
        _catalog_cache.set(key, payload)
    return payload


def clear_catalog_cache() -> int:
    return _catalog_cache.clear()
