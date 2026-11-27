"""FastAPI application factory, lifespan, middleware, global exception handlers, and router mounting."""

from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.controllers.link_analysis_controller import router as link_analysis_router
from app.schemas import ErrorResponse
from app.utils.exceptions import LinkAnalysisError
from app.utils.logger import get_logger, setup_logging

settings = get_settings()
setup_logging(settings.LOG_LEVEL)
app_log = get_logger("[APP_BOOTSTRAP]")


@asynccontextmanager
async def lifespan(app: FastAPI):
    app_log.info(
        f"Starting {settings.APP_NAME} v{settings.APP_VERSION} "
        f"(Primary LLM: {settings.LLM_PROVIDER.upper()} / {settings.GEMINI_MODEL})"
    )
    yield
    app_log.info("Shutting down Link Analysis API.")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "AI-Powered Website Link Analysis API generating Competitor Intelligence, "
        "Platform Search Queries, SEO Improvements, Top 5 Services, and Target Audience Personas."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(LinkAnalysisError)
async def domain_exception_handler(request: Request, exc: LinkAnalysisError):
    """Return structured JSON for all domain security, policy, extraction, and LLM errors."""
    app_log.warning(f"{exc.error_code} ({exc.status_code}): {exc.message}")
    body = ErrorResponse(
        success=False,
        error=exc.error_code,
        message=exc.message,
        details=exc.details,
    )
    return JSONResponse(status_code=exc.status_code, content=body.model_dump())


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Return consistent ErrorResponse for malformed request bodies."""
    body = ErrorResponse(
        success=False,
        error="REQUEST_VALIDATION_ERROR",
        message="Invalid request body. Expected JSON with a valid 'url' field.",
        details={"errors": exc.errors()},
    )
    return JSONResponse(status_code=422, content=body.model_dump())


@app.exception_handler(Exception)
async def unexpected_exception_handler(request: Request, exc: Exception):
    """Catch-all handler preventing raw stack traces from leaking to clients."""
    app_log.exception(f"Unhandled server error: {exc}")
    body = ErrorResponse(
        success=False,
        error="INTERNAL_SERVER_ERROR",
        message="An unexpected error occurred while analyzing the website.",
    )
    return JSONResponse(status_code=500, content=body.model_dump())


app.include_router(link_analysis_router)
