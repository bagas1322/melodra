import time
from typing import Any, Generic, TypeVar

T = TypeVar("T")


class TTLCache(Generic[T]):
    """Lightweight in-memory cache with per-entry expiration."""

    def __init__(self, default_ttl: int = 1800, max_size: int = 256) -> None:
        self._default_ttl = default_ttl
        self._max_size = max_size
        self._store: dict[str, tuple[float, T]] = {}

    def get(self, key: str) -> T | None:
        entry = self._store.get(key)
        if entry is None:
            return None
        expires_at, value = entry
        if time.monotonic() >= expires_at:
            self._store.pop(key, None)
            return None
        return value

    def set(self, key: str, value: T, ttl: int | None = None) -> None:
        if len(self._store) >= self._max_size:
            now = time.monotonic()
            expired = [k for k, (exp, _) in self._store.items() if now >= exp]
            for k in expired:
                self._store.pop(k, None)
            if len(self._store) >= self._max_size:
                oldest_key = min(self._store, key=lambda k: self._store[k][0])
                self._store.pop(oldest_key, None)
        self._store[key] = (time.monotonic() + (ttl if ttl is not None else self._default_ttl), value)

    def clear(self) -> int:
        count = len(self._store)
        self._store.clear()
        return count


def make_key(*parts: Any) -> str:
    return "|".join(str(p).strip().lower() for p in parts)
