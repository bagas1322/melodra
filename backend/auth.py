import base64
import os
import secrets
from pathlib import Path
from typing import Any
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter(tags=["auth"])


_ENV_MTIME: float | None = None


def _load_env_file(force: bool = False) -> None:
    global _ENV_MTIME
    env_path = Path(__file__).resolve().parent / ".env"
    if not env_path.exists():
        return
    mtime = env_path.stat().st_mtime
    if not force and _ENV_MTIME is not None and mtime == _ENV_MTIME:
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip()
        if force or _ENV_MTIME is not None:
            os.environ[key] = value
        else:
            os.environ.setdefault(key, value)
    _ENV_MTIME = mtime


_load_env_file(force=True)


class OAuthCallbackBody(BaseModel):
    code: str
    state: str | None = None


def _get_env(key: str, default: str = "") -> str:
    _load_env_file()
    return (os.getenv(key) or default).strip()


def _require_config(keys: list[str], provider_label: str) -> dict[str, str]:
    values = {k: _get_env(k) for k in keys}
    missing = [k for k, v in values.items() if not v]
    if missing:
        raise HTTPException(
            status_code=503,
            detail=f"{provider_label} OAuth belum dikonfigurasi di backend/.env ({', '.join(missing)}).",
        )
    return values


def _build_state(provider: str) -> str:
    return f"{provider}.{secrets.token_urlsafe(24)}"


def _frontend_redirect_uri(env_key: str) -> str:
    frontend_url = _get_env("FRONTEND_URL", "http://localhost:5173").rstrip("/")
    return _get_env(env_key, f"{frontend_url}/auth/callback")


@router.get("/google/login")
async def google_login() -> dict[str, str]:
    cfg = _require_config(["GOOGLE_CLIENT_ID"], "Google")
    state = _build_state("google")
    redirect_uri = _frontend_redirect_uri("GOOGLE_REDIRECT_URI")
    params = {
        "client_id": cfg["GOOGLE_CLIENT_ID"],
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "access_type": "offline",
        "prompt": "select_account",
    }
    return {
        "provider": "google",
        "state": state,
        "url": f"https://accounts.google.com/o/oauth2/v2/auth?{urlencode(params)}",
    }


@router.post("/google/callback")
async def google_callback(body: OAuthCallbackBody) -> dict[str, Any]:
    cfg = _require_config(["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"], "Google")
    redirect_uri = _frontend_redirect_uri("GOOGLE_REDIRECT_URI")

    async with httpx.AsyncClient(timeout=15.0) as client:
        token_resp = await client.post(
            "https://oauth2.googleapis.com/token",
            data={
                "code": body.code,
                "client_id": cfg["GOOGLE_CLIENT_ID"],
                "client_secret": cfg["GOOGLE_CLIENT_SECRET"],
                "redirect_uri": redirect_uri,
                "grant_type": "authorization_code",
            },
        )
        if token_resp.status_code != 200:
            raise HTTPException(
                status_code=401,
                detail=f"Gagal menukar kode otorisasi Google (HTTP {token_resp.status_code}).",
            )
        tokens = token_resp.json()
        access_token = tokens.get("access_token")
        if not access_token:
            raise HTTPException(status_code=401, detail="Google tidak mengembalikan access_token.")

        profile_resp = await client.get(
            "https://www.googleapis.com/oauth2/v3/userinfo",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        if profile_resp.status_code != 200:
            err_body = profile_resp.text.strip()[:240]
            raise HTTPException(
                status_code=401,
                detail=f"Gagal mengambil profil Google (HTTP {profile_resp.status_code}): {err_body}",
            )
        info = profile_resp.json()

    return {
        "provider": "google",
        "sessionToken": secrets.token_urlsafe(32),
        "user": {
            "id": str(info.get("sub") or ""),
            "name": info.get("name") or "Google User",
            "email": info.get("email") or "",
            "picture": info.get("picture") or "",
        },
    }


@router.get("/spotify/login")
async def spotify_login() -> dict[str, str]:
    cfg = _require_config(["SPOTIFY_CLIENT_ID"], "Spotify")
    state = _build_state("spotify")
    redirect_uri = _frontend_redirect_uri("SPOTIFY_REDIRECT_URI")
    params = {
        "client_id": cfg["SPOTIFY_CLIENT_ID"],
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": "user-read-email user-read-private",
        "state": state,
        "show_dialog": "true",
    }
    return {
        "provider": "spotify",
        "state": state,
        "url": f"https://accounts.spotify.com/authorize?{urlencode(params)}",
    }


@router.post("/spotify/callback")
async def spotify_callback(body: OAuthCallbackBody) -> dict[str, Any]:
    cfg = _require_config(["SPOTIFY_CLIENT_ID", "SPOTIFY_CLIENT_SECRET"], "Spotify")
    redirect_uri = _frontend_redirect_uri("SPOTIFY_REDIRECT_URI")
    basic_creds = base64.b64encode(
        f"{cfg['SPOTIFY_CLIENT_ID']}:{cfg['SPOTIFY_CLIENT_SECRET']}".encode("utf-8")
    ).decode("ascii")

    async with httpx.AsyncClient(timeout=15.0) as client:
        token_resp = await client.post(
            "https://accounts.spotify.com/api/token",
            data={
                "code": body.code,
                "redirect_uri": redirect_uri,
                "grant_type": "authorization_code",
            },
            headers={
                "Authorization": f"Basic {basic_creds}",
                "Content-Type": "application/x-www-form-urlencoded",
            },
        )
        if token_resp.status_code != 200:
            raise HTTPException(
                status_code=401,
                detail=f"Gagal menukar kode otorisasi Spotify (HTTP {token_resp.status_code}).",
            )
        tokens = token_resp.json()
        access_token = tokens.get("access_token")
        if not access_token:
            raise HTTPException(status_code=401, detail="Spotify tidak mengembalikan access_token.")

        profile_resp = await client.get(
            "https://api.spotify.com/v1/me",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        if profile_resp.status_code != 200:
            err_body = profile_resp.text.strip()[:240]
            raise HTTPException(
                status_code=401,
                detail=f"Gagal mengambil profil Spotify (HTTP {profile_resp.status_code}): {err_body}",
            )
        info = profile_resp.json()

    images = info.get("images") or []
    picture = images[0].get("url", "") if images else ""
    return {
        "provider": "spotify",
        "sessionToken": secrets.token_urlsafe(32),
        "user": {
            "id": str(info.get("id") or ""),
            "name": info.get("display_name") or info.get("id") or "Spotify User",
            "email": info.get("email") or "",
            "picture": picture,
        },
    }
