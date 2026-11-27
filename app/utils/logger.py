"""Colorful, structured Loguru logging configuration with clean & ANSI file sinks."""

import sys
from pathlib import Path
from loguru import logger

LOG_DIR = Path("logs")

BADGE_ALIASES = {
    "[APP_BOOTSTRAP]": "🚀 [BOOT]",
    "[API_GATEWAY]": "🌐 [API]",
    "[CONTROLLER]": "▶ [REQUEST]",
    "[SECURITY]": "🛡️ [SECURITY]",
    "[NSFW_GUARD]": "🔞 [NSFW_GUARD]",
    "[CACHE]": "⚡ [CACHE]",
    "[SCRAPER]": "🕸️ [SCRAPER]",
    "[TOKEN_BUDGET]": "🧹 [CLEANER]",
    "[LIVE_SEARCH | Section 1: Competitors]": "🔍 [LIVE_SEARCH]",
    "[AI_ENGINE]": "🧠 [AI_ENGINE]",
}


def _normalize_badge(record) -> None:
    raw = record["extra"].get("badge", "[SYSTEM]")
    record["extra"]["badge"] = BADGE_ALIASES.get(raw, raw)


def setup_logging(log_level: str = "INFO") -> None:
    """Configure Loguru with vibrant console badges, clean app.log, and ANSI app_colored.log."""
    LOG_DIR.mkdir(parents=True, exist_ok=True)
    logger.remove()

    logger.configure(
        extra={"badge": "⚙ [SYSTEM]"},
        patcher=_normalize_badge,
        levels=[
            {"name": "INFO", "color": "<cyan>"},
            {"name": "SUCCESS", "color": "<bold><green>"},
            {"name": "WARNING", "color": "<bold><yellow>"},
            {"name": "ERROR", "color": "<bold><red>"},
        ],
    )

    console_format = (
        "<green>{time:HH:mm:ss.SSS}</green> │ "
        "<level>{level: <7}</level> │ "
        "<bold><magenta>{extra[badge]: <18}</magenta></bold> │ "
        "<level>{message}</level>"
    )

    clean_file_format = (
        "{time:YYYY-MM-DD HH:mm:ss.SSS} | "
        "{level: <7} | "
        "{extra[badge]: <18} | "
        "{message}"
    )

    # 1. Vibrant Console Sink
    logger.add(
        sys.stderr,
        level=log_level.upper(),
        format=console_format,
        colorize=True,
        backtrace=True,
        diagnose=False,
    )

    # 2. Clean Text File Sink (zero ANSI escape codes for plain editors)
    logger.add(
        LOG_DIR / "app.log",
        level=log_level.upper(),
        format=clean_file_format,
        colorize=False,
        rotation="10 MB",
        retention="7 days",
        encoding="utf-8",
        enqueue=True,
    )

    # 3. ANSI Color-Preserved File Sink (for terminal viewers like `less -R` or `cat`)
    logger.add(
        LOG_DIR / "app_colored.log",
        level=log_level.upper(),
        format=console_format,
        colorize=True,
        rotation="10 MB",
        retention="7 days",
        encoding="utf-8",
        enqueue=True,
    )


def get_logger(badge: str):
    """Return a logger bound with a specific operational badge."""
    return logger.bind(badge=badge)
