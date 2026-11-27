"""AI Engine Brain: Native SDK Providers (Gemini, OpenAI), Prompting & Per-Section Telemetry."""

import asyncio
import time
from abc import ABC, abstractmethod

from app.config import Settings
from app.schemas import LinkAnalysisPayload
from app.services.content_cleaner import CleanedSiteContent
from app.utils.exceptions import LLMProviderError
from app.utils.logger import get_logger


class BaseLLMProvider(ABC):
    """Abstract interface for all LLM provider implementations."""

    provider_name: str
    model_name: str

    @abstractmethod
    async def analyze_website(
        self,
        content: CleanedSiteContent,
        live_snippets: list[str],
    ) -> LinkAnalysisPayload:
        """Generate structured 5-section analysis from cleaned website content."""

ai_log = get_logger("[AI_ENGINE]")

SYSTEM_PROMPT = """You are an expert Chief Marketing Officer (CMO), Competitive Intelligence Analyst, and Technical SEO Architect.
Your task is to analyze the provided website content and produce a strictly grounded, structured 5-section business intelligence report.

STRICT RULES:
1. GROUNDING: Base brand summary, products, services, and audience strictly on the extracted website content. Do NOT invent unrelated claims.
2. SECTION 1 (Competitor Analysis): Identify the top 3 to 5 credible real-world competitors in the same industry/category (minimum 3 required).
   - If 'Live Web Competitor Signals' are provided in the prompt, extract competitor names mentioned in those titles/snippets (e.g. 'Brand vs Competitor' or alternatives lists), select the top 3–5 strongest competitors, and set source='live_web_search' for every competitor supported by the snippets.
   - Any competitors supplemented solely from your market knowledge must have source='ai_suggested'.
3. SECTION 2 (Target Search Queries): Generate EXACTLY 5 high-intent search queries covering ALL 5 platforms: Google, Facebook, Instagram, LinkedIn, and X.
   - Tailor each query to the platform's user behavior (Google=commercial/service search, LinkedIn=B2B vendor discovery, Instagram=visual inspiration, Facebook=local/community discovery, X=real-time recommendations).
   - NEVER invent or fabricate search volume numbers or CPC metrics.
4. SECTION 3 (SEO Improvements): Audit the actual extracted Title, Meta Description, and headings. Provide primary, secondary, long-tail, and business keywords, an improved SEO title & meta description, and practical supporting content ideas (landing pages, FAQs, blogs).
5. SECTION 4 (Top 5 Services): Identify the 5 most important services. Tag services explicitly found on the website as source_type='extracted'. If fewer than 5 are explicitly listed, infer logical complementary offerings and tag them source_type='inferred'.
6. SECTION 5 (Target Audience): Identify primary/secondary audiences, industry segments, business types, customer profiles, geographic focus (only if evident on site, else 'Global / Not specified'), customer challenges, interests, and marketing segments.
7. WRITING STYLE: Write actual, ready-to-publish copy in every field. NEVER write meta-descriptions of what a field should contain (e.g., NEVER write "A concise summary highlighting...").
"""


def build_user_prompt(content: CleanedSiteContent, live_snippets: list[str]) -> str:
    """Assemble the compressed 4-tier website context and live competitor snippets."""
    parts = [
        f"Analyze the following website and generate the complete 5-section structured JSON report.\n\n{content.formatted_prompt_text}"
    ]
    if live_snippets:
        parts.append(
            "### Live Web Competitor Signals (Retrieved in Real Time)\n" + "\n".join(live_snippets)
        )
    else:
        parts.append(
            "### Live Web Competitor Signals\nNo live web search snippets available; identify credible competitors from market knowledge and mark source='ai_suggested'."
        )
    return "\n\n".join(parts)


def audit_and_log_sections(payload: LinkAnalysisPayload, provider_label: str) -> None:
    """Inspect each of the 5 sections individually and emit a clean visual tree breakdown."""
    tree_log = get_logger(f"📊 [{provider_label}]")

    comps = payload.competitor_analysis.competitors
    live_count = sum(1 for c in comps if c.source == "live_web_search")
    ai_count = len(comps) - live_count
    if len(comps) < 3:
        tree_log.warning(f"├─ Section 1 (Competitors) : {len(comps)} returned (minimum 3 recommended)")
    else:
        tree_log.info(
            f"├─ Section 1 (Competitors) : {len(comps)} competitors ({live_count} live search, {ai_count} AI)"
        )

    queries = payload.target_search_queries
    covered = {p.value for q in queries for p in q.platforms}
    missing = {"Google", "Facebook", "Instagram", "LinkedIn", "X"} - covered
    if missing:
        tree_log.warning(f"├─ Section 2 (Queries)     : {len(queries)} queries (missing: {', '.join(sorted(missing))})")
    else:
        tree_log.info(f"├─ Section 2 (Queries)     : {len(queries)} queries covering all 5 platforms")

    kw = payload.seo_improvements.keyword_recommendations
    tree_log.info(
        f"├─ Section 3 (SEO)         : Primary='{kw.primary_keyword}' | {len(kw.secondary_keywords)} secondary | {len(kw.long_tail_keywords)} long-tail"
    )

    svcs = payload.top_services
    extracted_cnt = sum(1 for s in svcs if s.source_type == "extracted")
    inferred_cnt = len(svcs) - extracted_cnt
    tree_log.info(f"├─ Section 4 (Services)    : {len(svcs)} services ({extracted_cnt} extracted, {inferred_cnt} inferred)")

    aud = payload.target_audience
    tree_log.info(
        f"└─ Section 5 (Audience)    : {len(aud.primary_audience)} primary & {len(aud.secondary_audience)} secondary segments"
    )


class GeminiProvider(BaseLLMProvider):
    """Google Gemini native SDK provider using response_schema enforcement."""

    def __init__(self, api_key: str, model_name: str, temperature: float = 0.2) -> None:
        self.provider_name = "gemini"
        self.model_name = model_name
        self._api_key = api_key
        self._temperature = temperature

    async def analyze_website(
        self,
        content: CleanedSiteContent,
        live_snippets: list[str],
    ) -> LinkAnalysisPayload:
        from google import genai
        from google.genai import types

        client = genai.Client(
            api_key=self._api_key,
            http_options=types.HttpOptions(api_version="v1beta"),
        )
        user_prompt = build_user_prompt(content, live_snippets)

        config_kwargs = dict(
            system_instruction=SYSTEM_PROMPT,
            response_mime_type="application/json",
            response_schema=LinkAnalysisPayload,
            temperature=self._temperature,
        )
        if "2.5" in self.model_name and hasattr(types, "ThinkingConfig"):
            config_kwargs["thinking_config"] = types.ThinkingConfig(thinking_budget=0)

        def _sync_call():
            return client.models.generate_content(
                model=self.model_name,
                contents=user_prompt,
                config=types.GenerateContentConfig(**config_kwargs),
            )

        response = await asyncio.to_thread(_sync_call)
        return LinkAnalysisPayload.model_validate_json(response.text)


class OpenAIProvider(BaseLLMProvider):
    """OpenAI native SDK provider using strict Pydantic response_format."""

    def __init__(self, api_key: str, model_name: str, temperature: float = 0.2) -> None:
        self.provider_name = "openai"
        self.model_name = model_name
        self._api_key = api_key
        self._temperature = temperature

    async def analyze_website(
        self,
        content: CleanedSiteContent,
        live_snippets: list[str],
    ) -> LinkAnalysisPayload:
        from openai import AsyncOpenAI

        client = AsyncOpenAI(api_key=self._api_key)
        user_prompt = build_user_prompt(content, live_snippets)

        completion = await client.beta.chat.completions.parse(
            model=self.model_name,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            response_format=LinkAnalysisPayload,
            temperature=self._temperature,
        )
        parsed = completion.choices[0].message.parsed
        if parsed is None:
            raise ValueError("OpenAI returned an empty parsed payload.")
        return parsed


class LLMOrchestrator:
    """Routes analysis requests to primary LLM provider with automatic fallback and section telemetry."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def _build_provider(self, provider_name: str) -> BaseLLMProvider | None:
        name = provider_name.lower().strip()
        if name == "gemini" and self._settings.GEMINI_API_KEY:
            return GeminiProvider(
                api_key=self._settings.GEMINI_API_KEY,
                model_name=self._settings.GEMINI_MODEL,
                temperature=self._settings.LLM_TEMPERATURE,
            )
        if name == "openai" and self._settings.OPENAI_API_KEY:
            return OpenAIProvider(
                api_key=self._settings.OPENAI_API_KEY,
                model_name=self._settings.OPENAI_MODEL,
                temperature=self._settings.LLM_TEMPERATURE,
            )
        if name == "mock":
            from app.services.mock_provider import MockProvider

            return MockProvider()
        return None

    async def generate_analysis(
        self,
        content: CleanedSiteContent,
        live_snippets: list[str],
    ) -> tuple[LinkAnalysisPayload, str, str]:
        """Execute primary provider, fall back on failure, and emit per-section logs."""
        primary_name = self._settings.LLM_PROVIDER.lower()
        fallback_name = self._settings.FALLBACK_LLM_PROVIDER.lower()

        providers_to_try: list[BaseLLMProvider] = []
        primary = self._build_provider(primary_name)
        if primary:
            providers_to_try.append(primary)
        else:
            ai_log.warning(
                f"[All Sections] Primary provider '{primary_name}' is not configured (missing API key)."
            )

        if fallback_name != primary_name:
            fallback = self._build_provider(fallback_name)
            if fallback:
                providers_to_try.append(fallback)

        if not providers_to_try and self._settings.ALLOW_MOCK_FALLBACK_WHEN_NO_KEYS:
            from app.services.mock_provider import MockProvider

            ai_log.warning(
                "[All Sections] No live LLM API keys found in environment. Using Deterministic Mock Provider."
            )
            providers_to_try.append(MockProvider())

        if not providers_to_try:
            raise LLMProviderError(
                "No LLM provider is configured. Set GEMINI_API_KEY or OPENAI_API_KEY in .env."
            )

        last_error: Exception | None = None
        for idx, provider in enumerate(providers_to_try):
            label = f"{provider.provider_name.upper()} ({provider.model_name})"
            try:
                start = time.perf_counter()
                payload = await asyncio.wait_for(
                    provider.analyze_website(content, live_snippets),
                    timeout=self._settings.LLM_TIMEOUT_SECONDS,
                )
                elapsed = round(time.perf_counter() - start, 2)
                ai_log.success(
                    f"[{label} | All Sections] Generated structured 5-section analysis in {elapsed}s"
                )
                audit_and_log_sections(payload, provider_label=provider.model_name)
                return payload, provider.provider_name, provider.model_name
            except Exception as exc:
                last_error = exc
                has_next = idx + 1 < len(providers_to_try)
                if has_next:
                    next_p = providers_to_try[idx + 1]
                    get_logger(f"[AI_ENGINE | {provider.model_name} | All Sections]").warning(
                        f"Provider failed ({type(exc).__name__}: {exc}). "
                        f"Routing payload to fallback: {next_p.provider_name.upper()} ({next_p.model_name})."
                    )
                else:
                    get_logger(f"[AI_ENGINE | {provider.model_name} | All Sections]").error(
                        f"Final provider failed ({type(exc).__name__}: {exc})."
                    )

        raise LLMProviderError(
            "All configured LLM providers failed to generate website analysis.",
            details={"last_error": str(last_error)},
        )
