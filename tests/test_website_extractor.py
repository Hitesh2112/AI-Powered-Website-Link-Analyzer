"""Unit tests for Adaptive Dual-Engine Website Extractor & SPA detection."""

import pytest
from unittest.mock import AsyncMock, patch
from app.services.website_extractor import ExtractedRawPage, detect_spa_shell, extract_website_html


def test_detect_spa_shell_identifies_react_empty_root():
    spa_html = '<html><body><div id="root"></div><script src="/bundle.js"></script></body></html>'
    is_spa, reason = detect_spa_shell(spa_html)
    assert is_spa is True
    assert "Minimal visible text" in reason or "Empty SPA" in reason


def test_detect_spa_shell_allows_normal_ssr_page():
    rich_body = " ".join(["Enterprise software platform for modern businesses."] * 15)
    ssr_html = f"<html><body><main><h1>Welcome</h1><p>{rich_body}</p></main></body></html>"
    is_spa, _ = detect_spa_shell(ssr_html)
    assert is_spa is False


@pytest.mark.asyncio
async def test_playwright_fallback_failure_degrades_gracefully():
    spa_page = ExtractedRawPage(
        url="https://spa.example.com",
        final_url="https://spa.example.com",
        html="<html><head><title>SPA App</title></head><body><div id='root'></div></body></html>",
        status_code=200,
        extraction_method="fast_http",
        elapsed_ms=120.0,
    )
    with (
        patch("app.services.website_extractor.fetch_with_fast_http", new=AsyncMock(return_value=spa_page)),
        patch("app.services.website_extractor.fetch_with_playwright", new=AsyncMock(return_value=None)),
    ):
        result = await extract_website_html("https://spa.example.com", enable_nsfw_filter=False)
        assert result.extraction_method == "fast_http"
        assert "SPA App" in result.html
