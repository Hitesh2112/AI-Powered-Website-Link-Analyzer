"""URL syntax validation and multi-layer SSRF (Server-Side Request Forgery) protection."""

import asyncio
import ipaddress
import socket
from urllib.parse import urlparse
import httpx

from app.utils.exceptions import InvalidURLError, SSRFSecurityViolation
from app.utils.logger import get_logger

sec_log = get_logger("[SECURITY]")

ALLOWED_SCHEMES = {"http", "https"}
ALLOWED_PORTS = {None, 80, 443}
CGNAT_NETWORK = ipaddress.ip_network("100.64.0.0/10")


def validate_url_syntax(raw_url: str) -> str:
    """Validate URL syntax, scheme, embedded credentials, and destination port."""
    if not raw_url or not isinstance(raw_url, str):
        raise InvalidURLError("URL must be a non-empty string.")

    url = raw_url.strip()
    parsed = urlparse(url)

    if parsed.scheme.lower() not in ALLOWED_SCHEMES:
        sec_log.warning(f"Rejected URL '{url}': Unsupported scheme '{parsed.scheme}'")
        raise InvalidURLError(
            f"Unsupported URL scheme '{parsed.scheme}'. Only http and https are allowed.",
            details={"url": url, "scheme": parsed.scheme},
        )

    if not parsed.hostname:
        raise InvalidURLError("URL must include a valid hostname.", details={"url": url})

    if parsed.username or parsed.password:
        sec_log.warning(f"Rejected URL '{url}': Embedded credentials are not permitted")
        raise InvalidURLError(
            "URLs containing embedded username/password credentials are not allowed.",
            details={"url": url},
        )

    try:
        port = parsed.port
    except ValueError:
        raise InvalidURLError("URL contains an invalid port number.", details={"url": url})

    if port not in ALLOWED_PORTS:
        sec_log.warning(f"Rejected URL '{url}': Restricted port {port}")
        raise InvalidURLError(
            f"Port {port} is not allowed. Only standard web ports (80, 443) are permitted.",
            details={"url": url, "port": port},
        )

    return url


def is_ip_restricted(ip_str: str) -> tuple[bool, str]:
    """Check if an IPv4 or IPv6 address belongs to any private, loopback, or metadata range."""
    try:
        ip_obj = ipaddress.ip_address(ip_str)
    except ValueError:
        return True, "Invalid IP format"

    # Unwrap IPv4-mapped IPv6 addresses (e.g., ::ffff:127.0.0.1)
    if isinstance(ip_obj, ipaddress.IPv6Address) and ip_obj.ipv4_mapped:
        ip_obj = ip_obj.ipv4_mapped

    if ip_obj.is_loopback:
        return True, "Loopback address (e.g. 127.0.0.1 / ::1)"
    if ip_obj.is_private:
        return True, "Private RFC1918 / ULA network"
    if ip_obj.is_link_local:
        return True, "Link-local / Cloud Metadata address (169.254.x.x)"
    if ip_obj.is_multicast:
        return True, "Multicast address"
    if ip_obj.is_reserved:
        return True, "Reserved IP block"
    if ip_obj.is_unspecified:
        return True, "Unspecified address (0.0.0.0 / ::)"
    if isinstance(ip_obj, ipaddress.IPv4Address) and ip_obj in CGNAT_NETWORK:
        return True, "Carrier-Grade NAT (100.64.0.0/10)"

    return False, "Public routable IP"


async def verify_ssrf_safe(url: str) -> str:
    """Resolve hostname via DNS and verify all resolved IPs are public and safe."""
    parsed = urlparse(url)
    hostname = parsed.hostname
    if not hostname:
        raise InvalidURLError("Missing hostname in URL.", details={"url": url})

    # Fast check if hostname itself is a raw IP literal
    try:
        ipaddress.ip_address(hostname)
        restricted, reason = is_ip_restricted(hostname)
        if restricted:
            sec_log.error(f"SSRF BLOCKED: Direct restricted IP '{hostname}' ({reason})")
            raise SSRFSecurityViolation(
                f"Access to restricted IP address '{hostname}' is blocked ({reason}).",
                details={"url": url, "ip": hostname, "reason": reason},
            )
        sec_log.info(f"SSRF Check Passed: '{url}' -> Public IP {hostname}")
        return hostname
    except ValueError:
        pass  # Hostname is a domain name, proceed to DNS resolution

    port = parsed.port or (443 if parsed.scheme.lower() == "https" else 80)
    loop = asyncio.get_running_loop()

    try:
        addr_info = await loop.getaddrinfo(hostname, port, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        sec_log.warning(f"DNS resolution failed for '{hostname}': {exc}")
        raise InvalidURLError(
            f"Could not resolve domain '{hostname}'. Please verify the URL.",
            details={"url": url, "hostname": hostname, "dns_error": str(exc)},
        )

    resolved_ips = list({info[4][0] for info in addr_info if info[4]})
    if not resolved_ips:
        raise InvalidURLError(f"No IP addresses resolved for '{hostname}'.", details={"url": url})

    for ip_str in resolved_ips:
        restricted, reason = is_ip_restricted(ip_str)
        if restricted:
            sec_log.error(
                f"SSRF BLOCKED: Hostname '{hostname}' resolved to restricted IP '{ip_str}' ({reason})"
            )
            raise SSRFSecurityViolation(
                f"SSRF Protection: '{hostname}' resolved to restricted internal address ({reason}).",
                details={"url": url, "hostname": hostname, "ip": ip_str, "reason": reason},
            )

    sec_log.info(f"SSRF Check Passed: '{url}' resolved to public IP(s) {', '.join(resolved_ips)}")
    return resolved_ips[0]


class SSRFProtectedAsyncTransport(httpx.AsyncBaseTransport):
    """Custom HTTPX transport that enforces SSRF checks on every request and redirect hop."""

    def __init__(self, enable_ssrf_protection: bool = True, **kwargs) -> None:
        self._enable_ssrf = enable_ssrf_protection
        self._transport = httpx.AsyncHTTPTransport(**kwargs)

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        if self._enable_ssrf:
            url_str = str(request.url)
            validate_url_syntax(url_str)
            await verify_ssrf_safe(url_str)
        return await self._transport.handle_async_request(request)

    async def aclose(self) -> None:
        await self._transport.aclose()
