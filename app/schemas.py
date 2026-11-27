"""Pydantic v2 request, structured LLM output, and API response schemas."""

from enum import Enum
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class PlatformEnum(str, Enum):
    """Supported search & social discovery platforms."""

    GOOGLE = "Google"
    FACEBOOK = "Facebook"
    INSTAGRAM = "Instagram"
    LINKEDIN = "LinkedIn"
    X = "X"


class LinkAnalysisRequest(BaseModel):
    """Incoming request payload for POST /link-analysis."""

    url: str = Field(..., description="Valid public website URL (http or https)", examples=["https://stripe.com"])
    force_refresh: bool = Field(
        default=False,
        description="Set to true to bypass the in-memory TTL cache and run a fresh analysis.",
    )


class BrandInfo(BaseModel):
    """High-level brand summary extracted and synthesized from the site."""

    name: str
    category: str
    summary: str = Field(
        ...,
        description="Actual 1-2 sentence factual overview of what the brand does (write real copy, never meta-instructions).",
    )


class CompetitorDetail(BaseModel):
    """Individual competitor comparison entry."""

    competitor_name: str
    main_service: str
    target_market: str
    strengths: list[str]
    weaknesses_or_gaps: list[str]
    source: Literal["live_web_search", "ai_suggested"] = Field(
        default="ai_suggested",
        description="Indicates whether competitor was grounded via live web search or AI knowledge.",
    )


class CompetitorAnalysis(BaseModel):
    """Section 1: Competitor vs Your Brand Details."""

    brand_overview: str
    main_products_and_services: list[str]
    competitors: list[CompetitorDetail]
    brand_competitive_advantages: list[str]
    opportunities_to_improve_positioning: list[str]


class TargetSearchQuery(BaseModel):
    """Section 2: Platform-tailored customer search query (no invented search volumes)."""

    query: str
    platforms: list[PlatformEnum]
    intent: str
    business_relevance: str
    target_audience: str


class KeywordRecommendations(BaseModel):
    """Keyword intelligence grouping."""

    primary_keyword: str
    secondary_keywords: list[str]
    long_tail_keywords: list[str]
    relevant_business_keywords: list[str]


class SEOTitleRecommendation(BaseModel):
    """Recommended SEO title details."""

    recommended_title: str
    primary_keyword_included: str
    title_structure: str


class MetaDescriptionRecommendation(BaseModel):
    """Recommended SEO meta description details."""

    recommended_meta_description: str = Field(
        ...,
        description="Ready-to-publish 140-160 character SEO meta description.",
    )
    summary: str = Field(
        ...,
        description="Short, human-friendly 1-sentence business pitch summarizing what the company offers (write actual copy, not 'A concise summary highlighting...').",
    )
    relevant_keywords: list[str]


class SupportingContentItem(BaseModel):
    """Suggested supporting content asset."""

    content_type: str = Field(..., description="e.g., Service Landing Page, FAQ, Blog Topic, Industry Page")
    topic: str
    purpose: str


class SEOImprovement(BaseModel):
    """Section 3: Practical SEO improvements."""

    keyword_recommendations: KeywordRecommendations
    seo_title: SEOTitleRecommendation
    meta_description: MetaDescriptionRecommendation
    additional_support_content: list[SupportingContentItem]


class ServiceItem(BaseModel):
    """Section 4: Identified or inferred core business service."""

    service_name: str
    description: str
    target_industry: str
    target_customer: str
    main_benefit: str
    source_type: Literal["extracted", "inferred"] = Field(
        default="extracted",
        description="'extracted' if explicitly found on the site, 'inferred' if deduced by AI.",
    )


class TargetAudience(BaseModel):
    """Section 5: Target audience identification and marketing segments."""

    primary_audience: list[str]
    secondary_audience: list[str]
    industry_segments: list[str]
    business_types: list[str]
    customer_profiles: list[str]
    geographic_focus: Optional[str] = Field(
        default=None,
        description="Geographic focus if stated on the site, else null/Global.",
    )
    customer_needs_and_challenges: list[str]
    potential_customer_interests: list[str]
    recommended_marketing_segments: list[str]


class LinkAnalysisPayload(BaseModel):
    """Structured output contract enforced directly on the LLM provider."""

    brand: BrandInfo
    competitor_analysis: CompetitorAnalysis
    target_search_queries: list[TargetSearchQuery]
    seo_improvements: SEOImprovement
    top_services: list[ServiceItem]
    target_audience: TargetAudience


class AnalysisSections(BaseModel):
    """The five required analysis sections nested under 'analysis'."""

    competitor_analysis: CompetitorAnalysis
    target_search_queries: list[TargetSearchQuery]
    seo_improvements: SEOImprovement
    top_services: list[ServiceItem]
    target_audience: TargetAudience


class ResponseMetadata(BaseModel):
    """Execution telemetry returned with every successful analysis."""

    provider: str
    model_used: str
    extraction_method: str
    input_tokens_estimated: int
    execution_time_seconds: float
    cached: bool = False


class LinkAnalysisResponse(BaseModel):
    """Final REST API response for POST /link-analysis."""

    success: bool = True
    website: str
    brand: BrandInfo
    analysis: AnalysisSections
    metadata: ResponseMetadata


class ErrorResponse(BaseModel):
    """Standardized error contract returned on 4xx/5xx failures."""

    success: bool = False
    error: str
    message: str
    details: dict[str, Any] = Field(default_factory=dict)
