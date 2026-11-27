"""Async-safe Bounded In-Memory LRU + TTL Cache with canonical URL normalization."""

import asyncio
import hashlib
import time
from typing import Any, Optional
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse
from cachetools import TTLCache

from app.utils.logger import get_logger

cache_log = get_logger("[CACHE]")

TRACKING_PARAMS = {
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
    "fbclid",
    "gclid",
    "ref",
}


def normalize_cache_url(url: str) -> str:
    """Normalize URL so equivalent variants (trailing slash, UTM params, case) share a cache key."""
    parsed = urlparse(url.strip())
    scheme = parsed.scheme.lower()
    netloc = parsed.netloc.lower()
    path = parsed.path or "/"
    if path != "/" and path.endswith("/"):
        path = path.rstrip("/")

    filtered_query = [
        (k, v)
        for k, v in parse_qsl(parsed.query, keep_blank_values=True)
        if k.lower() not in TRACKING_PARAMS
    ]
    query_str = urlencode(sorted(filtered_query))

    return urlunparse((scheme, netloc, path, "", query_str, ""))


def make_cache_key(url: str) -> str:
    """Generate SHA-256 hash key from normalized canonical URL."""
    normalized = normalize_cache_url(url)
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


class LinkAnalysisCache:
    """Thread/async-safe bounded LRU + TTL cache."""

    def __init__(self, maxsize: int = 500, ttl: int = 3600) -> None:
        self._cache: TTLCache = TTLCache(maxsize=maxsize, ttl=ttl)
        self._lock = asyncio.Lock()
        self._ttl = ttl

    async def get(self, url: str) -> Optional[Any]:
        """Return cached response if present and not expired, else None."""
        key = make_cache_key(url)
        async with self._lock:
            entry = self._cache.get(key)
            if entry is None:
                cache_log.info(f"Cache MISS for '{url}' (key={key[:10]}...)")
                return None
            stored_at, value = entry
            age_s = round(time.time() - stored_at, 1)
            cache_log.info(f"Cache HIT for '{url}' (key={key[:10]}..., age={age_s}s)")
            return value

    async def set(self, url: str, value: Any) -> None:
        """Store analysis response in TTL cache."""
        key = make_cache_key(url)
        async with self._lock:
            self._cache[key] = (time.time(), value)
            cache_log.info(
                f"Stored analysis in cache for '{url}' (key={key[:10]}..., ttl={self._ttl}s, size={len(self._cache)})"
            )

    async def clear(self) -> None:
        """Clear all cached entries."""
        async with self._lock:
            self._cache.clear()
            cache_log.info("Cache cleared.")
