"""Deterministic offline Mock LLM provider for testing and keyless local demos."""

from urllib.parse import urlparse

from app.schemas import (
    BrandInfo,
    CompetitorAnalysis,
    CompetitorDetail,
    KeywordRecommendations,
    LinkAnalysisPayload,
    MetaDescriptionRecommendation,
    PlatformEnum,
    SEOImprovement,
    SEOTitleRecommendation,
    ServiceItem,
    SupportingContentItem,
    TargetAudience,
    TargetSearchQuery,
)
from app.services.content_cleaner import CleanedSiteContent
from app.services.llm_service import BaseLLMProvider


class MockProvider(BaseLLMProvider):
    """Deterministic offline provider derived from extracted website content for testing/demo."""

    def __init__(self) -> None:
        self.provider_name = "mock"
        self.model_name = "deterministic-mock-v1"

    async def analyze_website(
        self,
        content: CleanedSiteContent,
        live_snippets: list[str],
    ) -> LinkAnalysisPayload:
        domain = (urlparse(content.url).hostname or "example.com").replace("www.", "")
        brand_name = content.og_site_name or (
            content.title.split("|")[0].split("-")[0].strip() if content.title else domain
        )
        brand_name = brand_name[:50] or domain
        summary = content.meta_description or content.og_description or (
            content.core_text[:220]
            if content.core_text
            else f"Digital platform and services provided by {brand_name}."
        )
        service_seeds = (
            content.nav_items[:4]
            or content.subheadings[:4]
            or ["Core Platform", "Consulting", "API Integration"]
        )
        comp_source = "live_web_search" if live_snippets else "ai_suggested"

        return LinkAnalysisPayload(
            brand=BrandInfo(
                name=brand_name,
                category="Digital Solutions & Online Services",
                summary=summary,
            ),
            competitor_analysis=CompetitorAnalysis(
                brand_overview=(
                    f"{brand_name} operates at {domain}, offering focused solutions highlighted "
                    "on its primary landing pages."
                ),
                main_products_and_services=service_seeds[:5],
                competitors=[
                    CompetitorDetail(
                        competitor_name=f"{brand_name} Alternative Alpha",
                        main_service="Enterprise Digital Platform",
                        target_market="Mid-Market & Enterprise",
                        strengths=["Established brand recognition", "Broad ecosystem integrations"],
                        weaknesses_or_gaps=["Higher pricing tiers", "Slower onboarding"],
                        source=comp_source,
                    ),
                    CompetitorDetail(
                        competitor_name="ModernStack Solutions",
                        main_service="Cloud Workflow Automation",
                        target_market="Startups & SMBs",
                        strengths=["Self-serve onboarding", "Modern UI"],
                        weaknesses_or_gaps=["Limited enterprise SLA", "Fewer regional options"],
                        source=comp_source,
                    ),
                    CompetitorDetail(
                        competitor_name="GlobalScale Technologies",
                        main_service="Managed Services & Infrastructure",
                        target_market="Global Enterprises",
                        strengths=["Global compliance certifications", "24/7 dedicated support"],
                        weaknesses_or_gaps=["Complex legacy UX", "Longer implementation cycles"],
                        source="ai_suggested",
                    ),
                ],
                brand_competitive_advantages=[
                    "Clear digital positioning and focused value proposition",
                    "Streamlined user journey across core offerings",
                ],
                opportunities_to_improve_positioning=[
                    "Publish detailed comparison pages against top category alternatives",
                    "Expand industry-specific case studies and ROI benchmarks",
                ],
            ),
            target_search_queries=[
                TargetSearchQuery(
                    query=f"best {service_seeds[0].lower()} platform for businesses",
                    platforms=[PlatformEnum.GOOGLE],
                    intent="Commercial / Service Search",
                    business_relevance=(
                        f"Captures high-intent buyers actively evaluating {brand_name}'s core offering."
                    ),
                    target_audience="Business Decision Makers",
                ),
                TargetSearchQuery(
                    query=f"{brand_name} enterprise solutions and partners",
                    platforms=[PlatformEnum.LINKEDIN],
                    intent="B2B Vendor Discovery",
                    business_relevance="Connects B2B buyers researching vendor credibility.",
                    target_audience="CTOs, Operations & Procurement Leads",
                ),
                TargetSearchQuery(
                    query=f"modern {service_seeds[0].lower()} workflow inspiration",
                    platforms=[PlatformEnum.INSTAGRAM],
                    intent="Visual Inspiration",
                    business_relevance="Showcases product UI, brand identity, and customer highlights.",
                    target_audience="Founders & Creative Teams",
                ),
                TargetSearchQuery(
                    query=f"recommended {service_seeds[0].lower()} services for small business",
                    platforms=[PlatformEnum.FACEBOOK],
                    intent="Community & Business Discovery",
                    business_relevance="Reaches SMB owners seeking peer-recommended providers.",
                    target_audience="SMB Owners & Entrepreneurs",
                ),
                TargetSearchQuery(
                    query=f"best {domain} alternatives and reviews",
                    platforms=[PlatformEnum.X],
                    intent="Real-Time Peer Recommendation",
                    business_relevance="Captures real-time developer and founder discussions.",
                    target_audience="Tech Early Adopters & Founders",
                ),
            ],
            seo_improvements=SEOImprovement(
                keyword_recommendations=KeywordRecommendations(
                    primary_keyword=f"{brand_name} {service_seeds[0]}",
                    secondary_keywords=[
                        f"{service_seeds[0]} solutions",
                        f"{brand_name} platform",
                        "automated workflows",
                    ],
                    long_tail_keywords=[
                        f"best {service_seeds[0].lower()} for growing teams",
                        f"how to scale with {brand_name}",
                    ],
                    relevant_business_keywords=["digital transformation", "B2B services", "cloud platform"],
                ),
                seo_title=SEOTitleRecommendation(
                    recommended_title=f"{brand_name} | {service_seeds[0]} & Digital Solutions",
                    primary_keyword_included=service_seeds[0],
                    title_structure="Brand Name | Primary Value Proposition & Core Service (Under 60 chars)",
                ),
                meta_description=MetaDescriptionRecommendation(
                    recommended_meta_description=(
                        f"Discover how {brand_name} delivers {service_seeds[0].lower()} to help teams scale faster. "
                        "Explore features, solutions, and get started today."
                    )[:158],
                    summary="Action-oriented summary highlighting core service and value.",
                    relevant_keywords=[brand_name, service_seeds[0], "digital solutions"],
                ),
                additional_support_content=[
                    SupportingContentItem(
                        content_type="Service Landing Page",
                        topic=f"Dedicated {service_seeds[0]} Solutions Page",
                        purpose="Capture high-intent commercial search traffic.",
                    ),
                    SupportingContentItem(
                        content_type="FAQ Page",
                        topic=f"{brand_name} Pricing, Onboarding & Security FAQ",
                        purpose="Target long-tail question queries and reduce buyer friction.",
                    ),
                    SupportingContentItem(
                        content_type="Blog Topic",
                        topic=f"How Modern Teams Optimize {service_seeds[0]} in 2026",
                        purpose="Build topical authority and top-of-funnel organic traffic.",
                    ),
                ],
            ),
            top_services=[
                ServiceItem(
                    service_name=service_seeds[0],
                    description=f"Core {service_seeds[0]} capability highlighted on {brand_name}.",
                    target_industry="Technology & Digital Commerce",
                    target_customer="Startups & Growth Teams",
                    main_benefit="Accelerates operational efficiency and time-to-value.",
                    source_type="extracted",
                ),
                ServiceItem(
                    service_name=service_seeds[1] if len(service_seeds) > 1 else "Workflow Automation",
                    description="Streamlines repetitive business processes with reliable tooling.",
                    target_industry="SaaS & Professional Services",
                    target_customer="Operations Managers",
                    main_benefit="Reduces manual overhead and human error.",
                    source_type="extracted" if len(service_seeds) > 1 else "inferred",
                ),
                ServiceItem(
                    service_name=service_seeds[2] if len(service_seeds) > 2 else "Analytics & Reporting",
                    description="Actionable visibility into performance metrics and outcomes.",
                    target_industry="Cross-Industry",
                    target_customer="Data & Leadership Teams",
                    main_benefit="Enables faster, data-backed strategic decisions.",
                    source_type="extracted" if len(service_seeds) > 2 else "inferred",
                ),
                ServiceItem(
                    service_name="Enterprise Integration & APIs",
                    description="Seamless connectivity with existing enterprise software stacks.",
                    target_industry="Enterprise & Mid-Market",
                    target_customer="Engineering & IT Teams",
                    main_benefit="Eliminates data silos across core business systems.",
                    source_type="inferred",
                ),
                ServiceItem(
                    service_name="Dedicated Onboarding & Support",
                    description="Guided implementation and ongoing technical advisory.",
                    target_industry="All Supported Verticals",
                    target_customer="Customer Success & Implementation Leads",
                    main_benefit="Ensures smooth rollout and rapid team adoption.",
                    source_type="inferred",
                ),
            ],
            target_audience=TargetAudience(
                primary_audience=["Growth-stage Startups", "Mid-Market Technology Teams"],
                secondary_audience=["Enterprise Innovation Units", "Independent Consultants"],
                industry_segments=["SaaS & Software", "E-Commerce", "Professional Services"],
                business_types=["B2B", "SMB", "Enterprise"],
                customer_profiles=["Founders & CEOs", "Product & Engineering Leaders", "Marketing Directors"],
                geographic_focus="Global",
                customer_needs_and_challenges=[
                    "Scaling operations without linearly increasing headcount",
                    "Integrating fragmented tools into a single reliable workflow",
                ],
                potential_customer_interests=[
                    "Process automation",
                    "Cost optimization",
                    "Modern developer tooling",
                ],
                recommended_marketing_segments=[
                    "LinkedIn ABM targeting Operations & Engineering VPs",
                    "High-intent Google Search campaigns around core service terms",
                ],
            ),
        )
