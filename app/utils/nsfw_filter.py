"""Three-tier NSFW & explicit adult content filter (Cloudflare DoH + TLD/Keyword + HTML RTA Meta)."""

import re
from urllib.parse import urlparse
import httpx
from bs4 import BeautifulSoup

from app.utils.exceptions import NSFWContentViolation
from app.utils.logger import get_logger

nsfw_log = get_logger("[NSFW_GUARD]")

ADULT_TLDS = {".xxx", ".adult", ".porn", ".sex", ".sexy", ".cam", ".tube"}
ADULT_DOMAIN_PATTERN = re.compile(
    r"(^|[.\-_])(porn|xxx|hentai|xvideos|xnxx|pornhub|xhamster|redtube|youporn|"
    r"chaturbate|onlyfans|brazzers|livejasmin|stripchat|cam4|erotic|nsfw|sexchat)([.\-_]|$)",
    re.IGNORECASE,
)
CLOUDFLARE_FAMILY_DOH = "https://family.cloudflare-dns.com/dns-query"


def check_domain_heuristics(url: str) -> None:
    """Tier 2: Instant check against adult TLDs and explicit domain patterns."""
    hostname = (urlparse(url).hostname or "").lower()
    for tld in ADULT_TLDS:
        if hostname.endswith(tld):
            nsfw_log.error(f"NSFW BLOCKED (Tier 2 Adult TLD): '{hostname}' matched '{tld}'")
            raise NSFWContentViolation(
                "The submitted URL uses a restricted adult top-level domain and cannot be analyzed.",
                details={"url": url, "hostname": hostname, "reason": f"Adult TLD {tld}"},
            )

    if ADULT_DOMAIN_PATTERN.search(hostname):
        nsfw_log.error(f"NSFW BLOCKED (Tier 2 Domain Heuristic): '{hostname}' matched explicit pattern")
        raise NSFWContentViolation(
            "The submitted URL has been flagged as adult/NSFW content and cannot be analyzed.",
            details={"url": url, "hostname": hostname, "reason": "Explicit domain keyword match"},
        )


async def check_cloudflare_family_doh(url: str, timeout: float = 2.5) -> None:
    """Tier 1: Real-time DNS-over-HTTPS lookup against Cloudflare Family (1.1.1.3)."""
    hostname = urlparse(url).hostname
    if not hostname:
        return

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.get(
                CLOUDFLARE_FAMILY_DOH,
                params={"name": hostname, "type": "A"},
                headers={"Accept": "application/dns-json"},
            )
            if resp.status_code != 200:
                nsfw_log.warning(
                    f"Cloudflare Family DoH returned HTTP {resp.status_code} for '{hostname}'; skipping Tier 1."
                )
                return

            data = resp.json()
            answers = data.get("Answer", [])
            for ans in answers:
                if ans.get("data") == "0.0.0.0":
                    nsfw_log.error(
                        f"NSFW BLOCKED (Tier 1 Cloudflare Family 1.1.1.3): '{hostname}' resolved to 0.0.0.0"
                    )
                    raise NSFWContentViolation(
                        "The submitted URL is flagged as adult/NSFW or unsafe content by Cloudflare Family DNS.",
                        details={
                            "url": url,
                            "hostname": hostname,
                            "reason": "Cloudflare Family 1.1.1.3 blocked domain",
                        },
                    )
            nsfw_log.info(f"Cloudflare Family DNS (1.1.1.3) Check Passed: '{hostname}' is safe")
    except NSFWContentViolation:
        raise
    except Exception as exc:
        # Graceful degradation if network blocks DoH or times out
        nsfw_log.warning(
            f"Cloudflare Family DoH check unavailable for '{hostname}' ({type(exc).__name__}); continuing with Tier 2/3."
        )


def check_html_nsfw_rating(html: str, url: str) -> None:
    """Tier 3: Inspect HTML meta rating tags (e.g., RTA-5042-1996-1400-1577-RTA, adult, mature)."""
    if not html:
        return

    soup = BeautifulSoup(html[:15000], "lxml")
    for meta in soup.find_all("meta", attrs={"name": re.compile(r"^rating$", re.I)}):
        content = (meta.get("content") or "").strip().lower()
        if "rta-5042-1996-1400-1577-rta" in content or content in {"adult", "mature", "18+", "restricted"}:
            nsfw_log.error(f"NSFW BLOCKED (Tier 3 HTML Rating Meta): '{url}' has rating='{content}'")
            raise NSFWContentViolation(
                "The submitted website declares an adult/RTA content rating and cannot be analyzed.",
                details={"url": url, "reason": f"HTML meta rating='{content}'"},
            )


async def verify_url_safe_from_nsfw(url: str) -> None:
    """Run Tier 2 (instant heuristics) and Tier 1 (Cloudflare Family DoH) checks."""
    check_domain_heuristics(url)
    await check_cloudflare_family_doh(url)
