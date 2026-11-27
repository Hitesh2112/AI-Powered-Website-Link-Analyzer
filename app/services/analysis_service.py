"""End-to-end orchestration pipeline for POST /link-analysis."""

import time
from urllib.parse import urlparse

from app.config import Settings
from app.schemas import AnalysisSections, LinkAnalysisResponse, ResponseMetadata
from app.services.competitor_search import search_live_competitors
from app.services.content_cleaner import clean_and_budget_html
from app.services.llm_service import LLMOrchestrator
from app.services.website_extractor import extract_website_html
from app.utils.cache import LinkAnalysisCache
from app.utils.nsfw_filter import verify_url_safe_from_nsfw
from app.utils.validators import validate_url_syntax, verify_ssrf_safe


class LinkAnalysisService:
    """Coordinates validation, security, caching, extraction, enrichment, and AI synthesis."""

    def __init__(self, settings: Settings, cache: LinkAnalysisCache) -> None:
        self._settings = settings
        self._cache = cache
        self._llm = LLMOrchestrator(settings)

    async def analyze_url(self, raw_url: str, force_refresh: bool = False) -> LinkAnalysisResponse:
        """Execute full 6-level link analysis pipeline."""
        start_time = time.perf_counter()

        # Level 1: Syntax, SSRF Protection & NSFW Guardrails
        normalized_url = validate_url_syntax(raw_url)
        if self._settings.ENABLE_SSRF_PROTECTION:
            await verify_ssrf_safe(normalized_url)
        if self._settings.ENABLE_NSFW_FILTER:
            await verify_url_safe_from_nsfw(normalized_url)

        # Level 2: Cache Check
        if not force_refresh:
            cached_resp = await self._cache.get(normalized_url)
            if cached_resp is not None:
                cached_copy = cached_resp.model_copy(deep=True)
                cached_copy.metadata.cached = True
                cached_copy.metadata.execution_time_seconds = round(time.perf_counter() - start_time, 3)
                return cached_copy

        # Level 3: Adaptive Dual-Engine Extraction (Fast HTTP + Playwright SPA Fallback)
        raw_page = await extract_website_html(
            url=normalized_url,
            http_timeout=self._settings.HTTP_TIMEOUT_SECONDS,
            playwright_timeout_ms=self._settings.PLAYWRIGHT_TIMEOUT_MS,
            enable_ssrf_protection=self._settings.ENABLE_SSRF_PROTECTION,
            enable_nsfw_filter=self._settings.ENABLE_NSFW_FILTER,
        )

        # Level 4: Content Cleaning, 4-Tier Prioritization & Token Budgeting
        cleaned = clean_and_budget_html(
            html=raw_page.html,
            url=raw_page.final_url,
            max_tokens=self._settings.MAX_INPUT_TOKENS,
        )

        # Level 4b: Live Competitor Web Search Enrichment (for Section 1)
        live_snippets: list[str] = []
        if self._settings.ENABLE_LIVE_COMPETITOR_SEARCH:
            raw_title = cleaned.og_site_name or cleaned.title or ""
            for sep in ["|", "—", "–", "-", ":"]:
                if sep in raw_title:
                    raw_title = raw_title.split(sep)[0]
            brand_hint = raw_title.strip()
            if not brand_hint or len(brand_hint.split()) > 4:
                brand_hint = (urlparse(raw_page.final_url).hostname or "").replace("www.", "").split(".")[0]
            live_snippets = await search_live_competitors(
                brand_name=brand_hint,
                url=raw_page.final_url,
                timeout=5.0,
            )

        # Level 5: AI Engine Brain
        payload, provider_used, model_used = await self._llm.generate_analysis(
            content=cleaned,
            live_snippets=live_snippets,
        )

        # Level 6: Assemble Response & Populate Cache
        total_elapsed = round(time.perf_counter() - start_time, 3)
        response = LinkAnalysisResponse(
            success=True,
            website=raw_page.final_url,
            brand=payload.brand,
            analysis=AnalysisSections(
                competitor_analysis=payload.competitor_analysis,
                target_search_queries=payload.target_search_queries,
                seo_improvements=payload.seo_improvements,
                top_services=payload.top_services,
                target_audience=payload.target_audience,
            ),
            metadata=ResponseMetadata(
                provider=provider_used,
                model_used=model_used,
                extraction_method=raw_page.extraction_method,
                input_tokens_estimated=cleaned.estimated_tokens,
                execution_time_seconds=total_elapsed,
                cached=False,
            ),
        )

        await self._cache.set(normalized_url, response)
        return response
