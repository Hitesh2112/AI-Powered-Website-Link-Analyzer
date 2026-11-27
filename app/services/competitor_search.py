"""Live Web Search Enrichment for Section 1 (Competitor Identification) to overcome LLM cutoffs."""

import asyncio
import time
from urllib.parse import urlparse

from app.utils.logger import get_logger

search_log = get_logger("[LIVE_SEARCH | Section 1: Competitors]")


def _sync_ddg_search(query_target: str, max_results: int = 8) -> list[str]:
    from ddgs import DDGS

    snippets: list[str] = []
    seen_urls: set[str] = set()
    queries = [f"{query_target} competitors alternatives"]

    ddgs = DDGS()
    for idx, q in enumerate(queries):
        try:
            results = ddgs.text(q, max_results=max_results)
            for item in results:
                title = item.get("title", "").strip()
                href = item.get("href", "").strip()
                body = item.get("body", "").strip()
                if title and body and href not in seen_urls:
                    seen_urls.add(href)
                    snippets.append(f"- {title} ({href}): {body[:450]}")
        except Exception:
            continue
        if idx == 0 and len(snippets) < 5:
            queries.append(f"top alternatives to {query_target}")

    return snippets[:10]


async def search_live_competitors(
    brand_name: str,
    url: str,
    timeout: float = 5.0,
) -> list[str]:
    """Run a fast async web search to gather at least 5-10 live competitor signals."""
    domain = (urlparse(url).hostname or "").replace("www.", "")
    query_target = brand_name.strip() or domain
    if not query_target:
        return []

    start = time.perf_counter()

    try:
        snippets = await asyncio.wait_for(
            asyncio.to_thread(_sync_ddg_search, query_target, 8),
            timeout=timeout,
        )
        elapsed_ms = round((time.perf_counter() - start) * 1000, 1)
        if snippets:
            search_log.info(
                f"Retrieved {len(snippets)} live web competitor snippets for '{query_target}' in {elapsed_ms}ms"
            )
        else:
            search_log.warning(
                f"Live web search returned 0 snippets for '{query_target}'; "
                "Section 1 (Competitors) will use AI market knowledge."
            )
        return snippets
    except asyncio.TimeoutError:
        search_log.warning(
            f"Live web search timed out after {timeout}s for '{query_target}'; "
            "Section 1 (Competitors) will gracefully degrade to AI market knowledge."
        )
        return []
    except Exception as exc:
        search_log.warning(
            f"Live web search unavailable ({type(exc).__name__}: {exc}); "
            "Section 1 (Competitors) will gracefully degrade to AI market knowledge."
        )
        return []
