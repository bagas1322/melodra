import base64
import hashlib
import io
import logging
from threading import Lock
from typing import Any

from cache import TTLCache

logger = logging.getLogger("melodra.bg_remove")

_cutout_cache: TTLCache[str] = TTLCache(default_ttl=1800, max_size=32)
_session_lock = Lock()
_rembg_session: Any = None


def _decode_data_url(image_data: str) -> bytes:
    raw = image_data.strip()
    if "," in raw and raw.startswith("data:"):
        _, raw = raw.split(",", 1)
    try:
        return base64.b64decode(raw, validate=False)
    except Exception as exc:
        raise ValueError("Data gambar base64 tidak valid.") from exc


def _get_session() -> Any:
    global _rembg_session
    if _rembg_session is not None:
        return _rembg_session
    with _session_lock:
        if _rembg_session is None:
            from rembg import new_session

            # u2netp (~4.7 MB) runs ~10x faster on CPU than full u2net (~176 MB).
            _rembg_session = new_session("u2netp")
    return _rembg_session


def warmup_bg_model() -> None:
    try:
        _get_session()
        logger.info("rembg u2netp session warmed up")
    except Exception as exc:
        logger.warning("rembg warmup skipped: %s", exc)


def remove_background_sync(image_data: str, max_side: int = 720) -> str:
    raw_bytes = _decode_data_url(image_data)
    if not raw_bytes:
        raise ValueError("File gambar kosong.")
    if len(raw_bytes) > 12 * 1024 * 1024:
        raise ValueError("Ukuran gambar terlalu besar (maksimal 12 MB).")

    digest = hashlib.sha256(raw_bytes).hexdigest()
    cached = _cutout_cache.get(digest)
    if cached:
        return cached

    try:
        from PIL import Image, ImageOps
        from rembg import remove
    except ImportError as exc:
        raise RuntimeError(
            "Library rembg/Pillow belum terpasang di backend."
        ) from exc

    with Image.open(io.BytesIO(raw_bytes)) as img:
        img = ImageOps.exif_transpose(img).convert("RGBA")
        w, h = img.size
        longest = max(w, h)
        if longest > max_side:
            scale = max_side / float(longest)
            img = img.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.Resampling.LANCZOS)

        buf_in = io.BytesIO()
        img.save(buf_in, format="PNG")
        src_png = buf_in.getvalue()

    session = _get_session()
    out_bytes = remove(src_png, session=session)
    cutout_b64 = base64.b64encode(out_bytes).decode("ascii")
    result = f"data:image/png;base64,{cutout_b64}"
    _cutout_cache.set(digest, result)
    logger.info("Removed background (%d bytes -> %d bytes)", len(src_png), len(out_bytes))
    return result
