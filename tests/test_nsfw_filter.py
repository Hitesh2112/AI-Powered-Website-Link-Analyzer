"""Unit tests for the Three-Tier NSFW & Adult Content Filter."""

import pytest
from app.utils.exceptions import NSFWContentViolation
from app.utils.nsfw_filter import check_domain_heuristics, check_html_nsfw_rating


@pytest.mark.parametrize(
    "nsfw_url",
    [
        "https://example.xxx",
        "https://site.adult/home",
        "https://my-porn-site.com",
        "https://nsfw.example.org",
    ],
)
def test_tier2_blocks_adult_tlds_and_keywords(nsfw_url: str):
    with pytest.raises(NSFWContentViolation):
        check_domain_heuristics(nsfw_url)


def test_tier2_allows_legitimate_business_domains():
    check_domain_heuristics("https://stripe.com")
    check_domain_heuristics("https://github.com/fastapi/fastapi")


def test_tier3_blocks_rta_and_adult_meta_ratings():
    rta_html = '<html><head><meta name="rating" content="RTA-5042-1996-1400-1577-RTA"></head><body>Test</body></html>'
    with pytest.raises(NSFWContentViolation):
        check_html_nsfw_rating(rta_html, "https://example.com")

    adult_html = '<html><head><meta name="rating" content="adult"></head><body>Test</body></html>'
    with pytest.raises(NSFWContentViolation):
        check_html_nsfw_rating(adult_html, "https://example.com")


def test_tier3_allows_normal_html():
    safe_html = '<html><head><title>Acme SaaS</title><meta name="description" content="Cloud tools"></head></html>'
    check_html_nsfw_rating(safe_html, "https://acme.com")
