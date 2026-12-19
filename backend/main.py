import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
import httpx
from pydantic import BaseModel

from auth import router as auth_router
from services.bg_remove import remove_background_sync
from services.audio import (
    clear_audio_cache,
    get_audio_diagnostics,
    get_cached_headers,
    get_cached_stream_by_key,
    resolve_audio_stream,
    resolve_video_stream,
)
from services.catalog import (
    clear_catalog_cache,
    get_album_detail,
    get_artist_detail,
    get_charts,
    get_discover_playlists,
    get_genre_tracks,
    get_playlist_detail,
    search_catalog_grouped,
)
from services.lyrics import clear_lyrics_cache, fetch_lyrics

_proxy_client: httpx.AsyncClient | None = None


def _get_proxy_client() -> httpx.AsyncClient:
    global _proxy_client
    if _proxy_client is None or _proxy_client.is_closed:
        _proxy_client = httpx.AsyncClient(
            timeout=httpx.Timeout(connect=8.0, read=25.0, write=10.0, pool=8.0),
            follow_redirects=True,
            limits=httpx.Limits(max_connections=40, max_keepalive_connections=20, keepalive_expiry=60.0),
        )
    return _proxy_client


@asynccontextmanager
async def lifespan(_app: FastAPI):
    yield
    global _proxy_client
    if _proxy_client is not None and not _proxy_client.is_closed:
        await _proxy_client.aclose()
        _proxy_client = None


app = FastAPI(title="Melodra API", version="1.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["Content-Range", "Accept-Ranges", "Content-Length", "Content-Type"],
)


app.include_router(auth_router, prefix="/auth")
app.include_router(auth_router, prefix="/api/auth")


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "melodra-api"}


@app.get("/search")
async def search(
    q: str = Query(..., min_length=1, max_length=160),
    limit: int = Query(30, ge=1, le=50),
) -> dict:
    grouped = await search_catalog_grouped(q, limit=limit)
    return {"query": q, **grouped}


@app.get("/album/{album_id}")
async def album_detail(album_id: str) -> dict:
    detail = await get_album_detail(album_id)
    if not detail:
        raise HTTPException(status_code=404, detail="Album not found.")
    return detail


@app.get("/playlist/{playlist_id}")
async def playlist_detail(playlist_id: str) -> dict:
    detail = await get_playlist_detail(playlist_id)
    if not detail:
        raise HTTPException(status_code=404, detail="Playlist not found.")
    return detail


@app.get("/artist/{artist_id}")
async def artist_detail(artist_id: str) -> dict:
    detail = await get_artist_detail(artist_id)
    if not detail:
        raise HTTPException(status_code=404, detail="Artist not found.")
    return detail


@app.get("/discover")
async def discover() -> dict:
    return await get_discover_playlists()


@app.get("/charts")
async def charts(
    region: str = Query("global", pattern="^(global|id)$"),
    limit: int = Query(15, ge=1, le=50),
) -> dict:
    tracks = await get_charts(region=region, limit=limit)
    return {"region": region, "tracks": tracks}


@app.get("/genre/{slug}")
async def genre_tracks(slug: str, limit: int = Query(16, ge=1, le=30)) -> dict:
    tracks = await get_genre_tracks(slug, limit=limit)
    return {"genre": slug, "tracks": tracks}


@app.get("/stream")
async def stream(
    title: str = Query(..., min_length=1),
    artist: str = Query(""),
    quality: str = Query(
        "standard",
        pattern="^(data_saver|youtube|standard|cd|hi_res|atmos|high|m4a|mp4|preview)$",
    ),
    fresh: bool = Query(False),
    duration: int = Query(0, ge=0),
) -> dict:
    try:
        result = await resolve_audio_stream(
            title=title,
            artist=artist,
            quality=quality,
            fresh=fresh,
            expected_duration=duration,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    if not result:
        raise HTTPException(status_code=404, detail=f"Audio stream not found for '{artist} - {title}'.")
    return result


@app.get("/video")
@app.get("/video-stream")
async def video_stream(
    title: str = Query(""),
    artist: str = Query(""),
    q: str = Query(""),
) -> dict:
    effective_title = title.strip() or q.strip()
    if not effective_title:
        raise HTTPException(status_code=400, detail="Query or title is required.")
    try:
        result = await resolve_video_stream(title=effective_title, artist=artist.strip())
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    if not result:
        raise HTTPException(status_code=404, detail=f"Video stream not found for '{artist} {effective_title}'.")
    return result


@app.get("/audio/{cache_key}")
async def audio_by_key(request: Request, cache_key: str):
    entry = get_cached_stream_by_key(cache_key)
    if not entry or not entry.get("url"):
        raise HTTPException(status_code=404, detail="Cached audio stream not found or expired.")
    try:
        return await audio_proxy(request=request, url=entry["url"], force_audio_mime=True)
    except HTTPException as exc:
        if exc.status_code in (403, 404, 410, 502) and entry.get("trackTitle"):
            fresh = await resolve_audio_stream(
                title=str(entry.get("trackTitle") or ""),
                artist=str(entry.get("trackArtist") or ""),
                quality=str(entry.get("quality") or "standard"),
                fresh=True,
            )
            if fresh and fresh.get("url"):
                return await audio_proxy(request=request, url=fresh["url"], force_audio_mime=True)
        raise


@app.get("/audio-proxy")
async def audio_proxy(
    request: Request,
    url: str = Query(..., min_length=10),
    force_audio_mime: bool = False,
):
    if not (url.startswith("https://") or url.startswith("http://")):
        raise HTTPException(status_code=400, detail="Invalid stream URL.")

    # Reuse yt-dlp's upstream headers so signed media hosts do not reject proxy requests with 403.
    headers: dict[str, str] = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36"
        ),
        "Accept-Encoding": "identity",
    }
    cached_headers = get_cached_headers(url)
    for k, v in cached_headers.items():
        if k.lower() not in ("host", "content-length", "accept-encoding"):
            headers[k] = v

    range_header = request.headers.get("range")
    if range_header:
        headers["Range"] = range_header

    client = _get_proxy_client()
    try:
        req = client.build_request("GET", url, headers=headers)
        upstream = await client.send(req, stream=True)
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Upstream connection error: {exc}") from exc

    if upstream.status_code not in (200, 206):
        status = upstream.status_code
        await upstream.aclose()
        raise HTTPException(status_code=status, detail=f"Upstream audio returned HTTP {status}.")

    upstream_ct = (upstream.headers.get("content-type") or "").lower()
    # Reject HTML/JSON responses so the browser <audio> tag never fails with "no supported source".
    if upstream_ct.startswith("text/") or "application/json" in upstream_ct:
        await upstream.aclose()
        raise HTTPException(status_code=502, detail="Upstream did not return a valid media stream.")

    normalized_ct = upstream.headers.get("content-type", "audio/mp4")
    if "octet-stream" in upstream_ct or not normalized_ct:
        normalized_ct = "audio/webm" if "webm" in url else "audio/mp4"
    elif "x-m4p" in upstream_ct or "x-m4a" in upstream_ct or "m4a" in upstream_ct:
        normalized_ct = "audio/mp4"
    elif force_audio_mime and "video/mp4" in upstream_ct:
        normalized_ct = "audio/mp4"

    response_headers: dict[str, str] = {
        "Accept-Ranges": upstream.headers.get("accept-ranges", "bytes"),
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
    }
    for key in ("content-length", "content-range"):
        if key in upstream.headers:
            response_headers[key.title()] = upstream.headers[key]

    async def body_stream():
        try:
            async for chunk in upstream.aiter_bytes(chunk_size=65536):
                yield chunk
        finally:
            await upstream.aclose()

    return StreamingResponse(
        body_stream(),
        status_code=upstream.status_code,
        headers=response_headers,
        media_type=normalized_ct,
    )


@app.get("/lyrics")
async def lyrics(
    title: str = Query(..., min_length=1),
    artist: str = Query(""),
    duration: int = Query(0, ge=0),
) -> dict:
    return await fetch_lyrics(title=title, artist=artist, duration=duration)


class RemoveBgBody(BaseModel):
    image: str


@app.post("/remove-bg")
@app.post("/api/remove-bg")
async def remove_bg(body: RemoveBgBody) -> dict[str, str]:
    try:
        cutout = await asyncio.to_thread(remove_background_sync, body.image)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Gagal memisahkan subjek: {exc}") from exc
    return {"cutout": cutout}


@app.get("/stream/diag")
async def stream_diag() -> dict:
    return get_audio_diagnostics()


@app.delete("/cache")
async def clear_cache() -> dict[str, int]:
    removed = clear_audio_cache() + clear_catalog_cache() + clear_lyrics_cache()
    return {"cleared": removed}
