"""HTML noise purging, 4-tier content prioritization, and sentence-boundary token budgeting."""

import re
from dataclasses import dataclass, field
from bs4 import BeautifulSoup
import trafilatura

from app.utils.exceptions import ExtractionEmptyError
from app.utils.logger import get_logger

budget_log = get_logger("[TOKEN_BUDGET]")

NOISE_TAGS = [
    "script",
    "style",
    "noscript",
    "svg",
    "canvas",
    "video",
    "audio",
    "iframe",
    "form",
    "input",
    "button",
    "select",
    "dialog",
    "map",
]

BOILERPLATE_CLASS_ID_REGEX = re.compile(
    r"(cookie|gdpr|consent|banner|footer|copyright|privacy|disclaimer|terms|"
    r"newsletter|modal|popup|social-share|ad-|ads-|sidebar-ad)",
    re.IGNORECASE,
)

SEPARATOR_NOISE_REGEX = re.compile(r"[-_=*]{4,}")
WHITESPACE_REGEX = re.compile(r"[ \t]+")
NEWLINE_REGEX = re.compile(r"\n{3,}")


@dataclass
class CleanedSiteContent:
    """Structured, token-budgeted representation of a website ready for LLM analysis."""

    url: str
    title: str = ""
    meta_description: str = ""
    og_site_name: str = ""
    og_title: str = ""
    og_description: str = ""
    h1_headings: list[str] = field(default_factory=list)
    subheadings: list[str] = field(default_factory=list)
    nav_items: list[str] = field(default_factory=list)
    core_text: str = ""
    faq_snippets: list[str] = field(default_factory=list)
    estimated_tokens: int = 0
    compression_ratio_pct: float = 0.0
    formatted_prompt_text: str = ""


def estimate_tokens(text: str) -> int:
    """Estimate token count (~4 chars per token for English web copy)."""
    return max(1, len(text) // 4) if text else 0


def truncate_at_sentence_boundary(text: str, max_chars: int) -> str:
    """Truncate text cleanly at the nearest sentence boundary without cutting mid-sentence."""
    if len(text) <= max_chars:
        return text

    sliced = text[:max_chars]
    last_period = max(sliced.rfind(". "), sliced.rfind("! "), sliced.rfind("? "))
    if last_period > int(max_chars * 0.5):
        return sliced[: last_period + 1].strip()
    return sliced.rsplit(" ", 1)[0].strip() + "..."


def _normalize_text(text: str) -> str:
    text = SEPARATOR_NOISE_REGEX.sub(" ", text)
    text = WHITESPACE_REGEX.sub(" ", text)
    text = NEWLINE_REGEX.sub("\n\n", text)
    return text.strip()


def clean_and_budget_html(html: str, url: str, max_tokens: int = 2000) -> CleanedSiteContent:
    """Clean raw HTML, extract 4-tier signals, and enforce strict token budget."""
    raw_len = len(html)
    soup = BeautifulSoup(html, "lxml")

    # Tier 1: Critical Brand Metadata (Never truncated)
    title = soup.title.get_text(" ", strip=True) if soup.title else ""

    def _get_meta(name: str | None = None, prop: str | None = None) -> str:
        attrs = {"name": re.compile(f"^{name}$", re.I)} if name else {"property": re.compile(f"^{prop}$", re.I)}
        tag = soup.find("meta", attrs=attrs)
        return (tag.get("content") or "").strip() if tag else ""

    meta_desc = _get_meta(name="description")
    og_site_name = _get_meta(prop="og:site_name")
    og_title = _get_meta(prop="og:title")
    og_desc = _get_meta(prop="og:description")

    # Tier 2: Navigation anchors (before boilerplate purge removes header nav)
    nav_items: list[str] = []
    for nav in soup.find_all("nav"):
        for a in nav.find_all("a"):
            txt = " ".join(a.get_text(" ", strip=True).split())
            if 2 <= len(txt) <= 40 and txt not in nav_items:
                nav_items.append(txt)
            if len(nav_items) >= 15:
                break

    # Purge noise tags & boilerplate CSS classes/IDs
    for tag in soup(NOISE_TAGS):
        tag.decompose()

    for node in list(soup.find_all(True)):
        if node.attrs is None:
            continue
        classes = " ".join(node.get("class") or [])
        node_id = node.get("id") or ""
        if BOILERPLATE_CLASS_ID_REGEX.search(f"{classes} {node_id}"):
            node.decompose()

    h1_headings = list(
        dict.fromkeys(
            " ".join(h.get_text(" ", strip=True).split())
            for h in soup.find_all("h1")
            if h.get_text(strip=True)
        )
    )[:5]

    subheadings = list(
        dict.fromkeys(
            " ".join(h.get_text(" ", strip=True).split())
            for h in soup.find_all(["h2", "h3"])
            if 3 <= len(h.get_text(strip=True)) <= 120
        )
    )[:25]

    # Tier 4: FAQ snippets (questions/summary tags)
    faq_snippets: list[str] = []
    for detail in soup.find_all("details")[:6]:
        q = detail.find("summary")
        if q:
            faq_snippets.append(" ".join(detail.get_text(" ", strip=True).split())[:220])

    # Tier 3: Main body extraction via Trafilatura (with BeautifulSoup fallback)
    cleaned_html_str = str(soup)
    core_text = trafilatura.extract(
        cleaned_html_str,
        include_comments=False,
        include_tables=True,
        no_fallback=False,
    ) or ""

    if len(core_text.strip()) < 120:
        paragraphs = [
            " ".join(p.get_text(" ", strip=True).split())
            for p in soup.find_all(["p", "li"])
            if len(p.get_text(strip=True)) > 20
        ]
        # Deduplicate while preserving order
        core_text = "\n".join(dict.fromkeys(paragraphs))

    core_text = _normalize_text(core_text)

    if not any([title, meta_desc, og_title, h1_headings, core_text]):
        budget_log.error(f"Zero extractable content found for '{url}'")
        raise ExtractionEmptyError(
            "No meaningful text or metadata could be extracted from the target website.",
            details={"url": url},
        )

    # Assemble Tier 1 & Tier 2 first (never truncated)
    tier1_lines = [
        f"URL: {url}",
        f"Title: {title}" if title else "",
        f"Site Name: {og_site_name}" if og_site_name else "",
        f"Meta Description: {meta_desc}" if meta_desc else "",
        f"OG Title: {og_title}" if og_title and og_title != title else "",
        f"OG Description: {og_desc}" if og_desc and og_desc != meta_desc else "",
        f"H1 Headings: {' | '.join(h1_headings)}" if h1_headings else "",
    ]
    tier1_block = "\n".join(line for line in tier1_lines if line)

    tier2_lines = [
        f"Navigation Menu Items: {', '.join(nav_items)}" if nav_items else "",
        f"Subheadings (H2/H3): {' | '.join(subheadings)}" if subheadings else "",
    ]
    tier2_block = "\n".join(line for line in tier2_lines if line)

    tier4_block = "\n".join(f"- {faq}" for faq in faq_snippets) if faq_snippets else ""

    # Allocate remaining token budget to Tier 3 Core Text
    max_total_chars = max_tokens * 4
    overhead_chars = len(tier1_block) + len(tier2_block) + len(tier4_block) + 180
    remaining_chars = max(600, max_total_chars - overhead_chars)

    budgeted_core_text = truncate_at_sentence_boundary(core_text, remaining_chars)

    sections = [
        "### Tier 1: Brand Metadata\n" + tier1_block,
    ]
    if tier2_block:
        sections.append("### Tier 2: Site Structure & Navigation\n" + tier2_block)
    if budgeted_core_text:
        sections.append("### Tier 3: Core Business Content\n" + budgeted_core_text)
    if tier4_block:
        sections.append("### Tier 4: FAQs & Supplementary Signals\n" + tier4_block)

    formatted_prompt = "\n\n".join(sections)
    est_tokens = estimate_tokens(formatted_prompt)
    raw_est_tokens = max(1, estimate_tokens(html))
    compression_pct = round(max(0.0, (1.0 - (len(formatted_prompt) / max(1, raw_len))) * 100), 1)

    budget_log.info(
        f"Content cleaned & compressed from {raw_len:,} HTML chars (~{raw_est_tokens:,} tokens) "
        f"to {est_tokens:,} tokens ({compression_pct}% reduction)"
    )

    return CleanedSiteContent(
        url=url,
        title=title,
        meta_description=meta_desc,
        og_site_name=og_site_name,
        og_title=og_title,
        og_description=og_desc,
        h1_headings=h1_headings,
        subheadings=subheadings,
        nav_items=nav_items,
        core_text=budgeted_core_text,
        faq_snippets=faq_snippets,
        estimated_tokens=est_tokens,
        compression_ratio_pct=compression_pct,
        formatted_prompt_text=formatted_prompt,
    )
