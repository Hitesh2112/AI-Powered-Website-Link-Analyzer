"""REST API controllers for Health Check and Link Analysis endpoints."""

from fastapi import APIRouter

from app.config import get_settings
from app.schemas import ErrorResponse, LinkAnalysisRequest, LinkAnalysisResponse
from app.services.analysis_service import LinkAnalysisService
from app.utils.cache import LinkAnalysisCache
from app.utils.logger import get_logger

settings = get_settings()
api_log = get_logger("[CONTROLLER]")

cache_manager = LinkAnalysisCache(
    maxsize=settings.CACHE_MAX_SIZE,
    ttl=settings.CACHE_TTL_SECONDS,
)
analysis_service = LinkAnalysisService(settings=settings, cache=cache_manager)

router = APIRouter()


@router.get("/health", tags=["Health"])
async def health_check():
    """Service health and configuration status."""
    return {
        "status": "healthy",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "primary_provider": settings.LLM_PROVIDER,
    }


@router.post(
    "/link-analysis",
    response_model=LinkAnalysisResponse,
    responses={
        400: {"model": ErrorResponse, "description": "Invalid URL, SSRF violation, or NSFW content"},
        422: {"model": ErrorResponse, "description": "Empty or unextractable website content"},
        502: {"model": ErrorResponse, "description": "Target website unreachable"},
        503: {"model": ErrorResponse, "description": "LLM provider unavailable"},
    },
    tags=["Link Analysis"],
)
async def analyze_link(request: LinkAnalysisRequest) -> LinkAnalysisResponse:
    """Analyze a website URL and return structured business, competitor, SEO, and audience insights."""
    api_log.info(
        f"Incoming POST /link-analysis for url='{request.url}' (force_refresh={request.force_refresh})"
    )
    return await analysis_service.analyze_url(
        raw_url=request.url,
        force_refresh=request.force_refresh,
    )
