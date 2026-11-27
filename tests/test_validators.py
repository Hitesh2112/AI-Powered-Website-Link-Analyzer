"""Unit tests for URL syntax validation and SSRF protection."""

import pytest
from app.utils.exceptions import InvalidURLError, SSRFSecurityViolation
from app.utils.validators import is_ip_restricted, validate_url_syntax, verify_ssrf_safe


def test_valid_urls():
    assert validate_url_syntax("https://example.com") == "https://example.com"
    assert validate_url_syntax("  http://stripe.com/docs  ") == "http://stripe.com/docs"


@pytest.mark.parametrize(
    "bad_url",
    [
        "",
        "ftp://example.com",
        "file:///etc/passwd",
        "javascript:alert(1)",
        "https://user:pass@example.com",
        "http://example.com:6379",
    ],
)
def test_invalid_url_syntax(bad_url: str):
    with pytest.raises(InvalidURLError):
        validate_url_syntax(bad_url)


@pytest.mark.parametrize(
    "ip_str,expected_restricted",
    [
        ("127.0.0.1", True),
        ("::1", True),
        ("10.0.0.1", True),
        ("172.16.0.1", True),
        ("192.168.1.100", True),
        ("169.254.169.254", True),
        ("100.64.0.1", True),
        ("0.0.0.0", True),
        ("::ffff:127.0.0.1", True),
        ("8.8.8.8", False),
        ("199.60.103.106", False),
    ],
)
def test_ip_restriction_checks(ip_str: str, expected_restricted: bool):
    restricted, _ = is_ip_restricted(ip_str)
    assert restricted is expected_restricted


@pytest.mark.asyncio
async def test_verify_ssrf_blocks_loopback_and_metadata():
    for dangerous in ["http://127.0.0.1", "http://169.254.169.254/latest/meta-data/", "http://10.0.0.5"]:
        with pytest.raises(SSRFSecurityViolation):
            await verify_ssrf_safe(dangerous)
