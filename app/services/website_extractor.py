"""Adaptive Dual-Engine Website Extractor (Fast HTTP Scraper + Headless Playwright Fallback)."""

import re
import time
from dataclasses import dataclass
import httpx
from bs4 import BeautifulSoup

from app.utils.exceptions import WebsiteUnreachableError
from app.utils.logger import get_logger
from app.utils.nsfw_filter import check_html_nsfw_rating
from app.utils.validators import SSRFProtectedAsyncTransport

scraper_log = get_logger("[SCRAPER]")

BROWSER_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
    "Sec-Fetch-User": "?1",
    "Upgrade-Insecure-Requests": "1",
}

BLOCKED_RESOURCE_TYPES = {"image", "media", "font", "stylesheet"}
JS_REQUIRED_PATTERN = re.compile(r"enable\s+javascript|javascript\s+is\s+required", re.IGNORECASE)


@dataclass
class ExtractedRawPage:
    """Raw HTML and extraction telemetry returned by the adaptive scraper."""

    url: str
    final_url: str
    html: str
    status_code: int
    extraction_method: str
    elapsed_ms: float


def detect_spa_shell(html: str) -> tuple[bool, str]:
    """Evaluate whether the fetched HTML is an empty client-side JavaScript SPA shell."""
    if not html or not html.strip():
        return True, "Empty HTML response"

    soup = BeautifulSoup(html, "lxml")
    for tag in soup(["script", "style", "noscript", "svg"]):
        tag.decompose()

    visible_text = " ".join(soup.get_text(" ", strip=True).split())
    if len(visible_text) < 250:
        return True, f"Minimal visible text ({len(visible_text)} chars < 250 threshold)"

    root_div = soup.find(id=re.compile(r"^(root|app|__next)$", re.I))
    if root_div and len(root_div.get_text(strip=True)) < 50 and len(visible_text) < 400:
        return True, "Empty SPA mount container (#root/#app)"

    if JS_REQUIRED_PATTERN.search(html) and len(visible_text) < 400:
        return True, "Page explicitly prompts to enable JavaScript"

    return False, "Standard HTML / Server-Side Rendered content detected"


async def fetch_with_fast_http(
    url: str,
    timeout: float = 10.0,
    enable_ssrf_protection: bool = True,
) -> ExtractedRawPage:
    """Fetch website HTML using async HTTPX with SSRF-protected custom transport."""
    start = time.perf_counter()
    transport = SSRFProtectedAsyncTransport(enable_ssrf_protection=enable_ssrf_protection)

    try:
        async with httpx.AsyncClient(
            transport=transport,
            headers=BROWSER_HEADERS,
            timeout=timeout,
            follow_redirects=True,
            max_redirects=5,
        ) as client:
            response = await client.get(url)
    except httpx.TimeoutException as exc:
        scraper_log.error(f"Fast HTTP Scraper timed out after {timeout}s for '{url}': {exc}")
        raise WebsiteUnreachableError(
            f"Website '{url}' timed out after {timeout} seconds.",
            details={"url": url, "timeout_seconds": timeout},
        )
    except httpx.HTTPError as exc:
        scraper_log.error(f"Fast HTTP Scraper network failure for '{url}': {exc}")
        raise WebsiteUnreachableError(
            f"Failed to connect to '{url}': {exc}",
            details={"url": url, "error": str(exc)},
        )

    elapsed_ms = round((time.perf_counter() - start) * 1000, 1)

    if response.status_code >= 400:
        scraper_log.warning(
            f"Fast HTTP Scraper received HTTP {response.status_code} from '{response.url}'"
        )
        raise WebsiteUnreachableError(
            f"Target website returned HTTP status {response.status_code}.",
            details={"url": str(response.url), "status_code": response.status_code},
        )

    html = response.text
    scraper_log.info(
        f"Fast HTTP Scraper (HTTPX + BeautifulSoup) succeeded in {elapsed_ms}ms "
        f"({len(html):,} HTML chars, status={response.status_code})"
    )

    return ExtractedRawPage(
        url=url,
        final_url=str(response.url),
        html=html,
        status_code=response.status_code,
        extraction_method="fast_http",
        elapsed_ms=elapsed_ms,
    )


async def fetch_with_playwright(url: str, timeout_ms: int = 5000) -> str | None:
    """Render JavaScript-heavy SPA pages using headless Chromium with resource blocking."""
    try:
        from playwright.async_api import async_playwright, TimeoutError as PlaywrightTimeoutError
    except ImportError:
        scraper_log.error(
            "Headless Browser (Playwright) is not installed. Falling back to Fast HTTP Scraper metadata."
        )
        return None

    start = time.perf_counter()
    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=True)
            context = await browser.new_context(
                viewport={"width": 1280, "height": 800},
                user_agent=BROWSER_HEADERS["User-Agent"],
            )
            page = await context.new_page()

            async def _abort_heavy_assets(route):
                if route.request.resource_type in BLOCKED_RESOURCE_TYPES:
                    await route.abort()
                else:
                    await route.continue_()

            await page.route("**/*", _abort_heavy_assets)

            try:
                await page.goto(url, wait_until="domcontentloaded", timeout=15000)
                await page.wait_for_selector("#root, #app, main, article, body", timeout=timeout_ms)
            except PlaywrightTimeoutError:
                scraper_log.warning(
                    f"Headless Browser (Playwright) selector wait timed out after {timeout_ms}ms for '{url}'; "
                    "capturing available rendered DOM."
                )

            rendered_html = await page.content()
            await browser.close()

            elapsed_ms = round((time.perf_counter() - start) * 1000, 1)
            scraper_log.info(
                f"Headless Browser (Playwright Chromium) rendered '{url}' in {elapsed_ms}ms "
                f"({len(rendered_html):,} HTML chars)"
            )
            return rendered_html
    except Exception as exc:
        scraper_log.error(
            f"Headless Browser (Playwright) crashed/failed for '{url}' ({type(exc).__name__}: {exc}). "
            "Falling back to Fast HTTP Scraper metadata."
        )
        return None


async def extract_website_html(
    url: str,
    http_timeout: float = 10.0,
    playwright_timeout_ms: int = 5000,
    enable_ssrf_protection: bool = True,
    enable_nsfw_filter: bool = True,
) -> ExtractedRawPage:
    """Adaptive scraper: Fast HTTP first, escalating to Playwright only for JS SPA shells."""
    raw_page = await fetch_with_fast_http(
        url=url,
        timeout=http_timeout,
        enable_ssrf_protection=enable_ssrf_protection,
    )

    is_spa, reason = detect_spa_shell(raw_page.html)
    if is_spa:
        scraper_log.warning(
            f"Dynamic JavaScript SPA detected ({reason}). Escalating to Headless Browser (Playwright)..."
        )
        rendered_html = await fetch_with_playwright(raw_page.final_url, timeout_ms=playwright_timeout_ms)
        if rendered_html and len(rendered_html) > len(raw_page.html):
            raw_page.html = rendered_html
            raw_page.extraction_method = "playwright_headless"

    if enable_nsfw_filter:
        check_html_nsfw_rating(raw_page.html, raw_page.final_url)

    return raw_page
