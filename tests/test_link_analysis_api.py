"""End-to-end integration tests for POST /link-analysis with mocked network/LLM."""

import pytest
from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient

from app.controllers.link_analysis_controller import analysis_service
from app.main import app
from app.services.mock_provider import MockProvider
from app.services.website_extractor import ExtractedRawPage

client = TestClient(app)


@pytest.mark.asyncio
async def test_health_endpoint():
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "healthy"


def test_ssrf_blocked_on_api_endpoint():
    resp = client.post("/link-analysis", json={"url": "http://127.0.0.1:8080/admin"})
    assert resp.status_code == 400
    data = resp.json()
    assert data["success"] is False
    assert data["error"] in {"INVALID_URL", "SSRF_SECURITY_VIOLATION"}


def test_nsfw_blocked_on_api_endpoint():
    with patch("app.services.analysis_service.verify_ssrf_safe", new=AsyncMock(return_value="1.2.3.4")):
        resp = client.post("/link-analysis", json={"url": "https://adult-site.xxx"})
    assert resp.status_code == 400
    data = resp.json()
    assert data["success"] is False
    assert data["error"] == "CONTENT_POLICY_VIOLATION"


def test_link_analysis_success_and_caching():
    sample_html = """
    <html>
      <head>
        <title>NovaPay | Modern Payment Infrastructure</title>
        <meta name="description" content="Global payment APIs for internet businesses.">
      </head>
      <body>
        <nav><a href="/payments">Payments</a><a href="/billing">Billing</a></nav>
        <h1>Financial Infrastructure for the Internet</h1>
        <p>Millions of companies of all sizes use NovaPay software and APIs to accept payments, send payouts, and manage businesses online.</p>
      </body>
    </html>
    """
    mock_page = ExtractedRawPage(
        url="https://novapay.example.com",
        final_url="https://novapay.example.com",
        html=sample_html,
        status_code=200,
        extraction_method="fast_http",
        elapsed_ms=95.0,
    )

    with (
        patch("app.services.analysis_service.verify_ssrf_safe", new=AsyncMock(return_value="93.184.216.34")),
        patch("app.services.analysis_service.verify_url_safe_from_nsfw", new=AsyncMock(return_value=None)),
        patch("app.services.analysis_service.extract_website_html", new=AsyncMock(return_value=mock_page)),
        patch("app.services.analysis_service.search_live_competitors", new=AsyncMock(return_value=[])),
        patch.object(analysis_service._llm, "_build_provider", return_value=MockProvider()),
    ):
        # First request: cache miss
        resp1 = client.post("/link-analysis", json={"url": "https://novapay.example.com", "force_refresh": True})
        assert resp1.status_code == 200
        body1 = resp1.json()
        assert body1["success"] is True
        assert body1["metadata"]["cached"] is False
        assert len(body1["analysis"]["competitor_analysis"]["competitors"]) >= 3
        assert len(body1["analysis"]["target_search_queries"]) == 5
        assert len(body1["analysis"]["top_services"]) == 5
        assert "seo_improvements" in body1["analysis"]
        assert "target_audience" in body1["analysis"]

        # Second request: cache hit
        resp2 = client.post("/link-analysis", json={"url": "https://novapay.example.com"})
        assert resp2.status_code == 200
        assert resp2.json()["metadata"]["cached"] is True
