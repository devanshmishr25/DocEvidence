import hmac
import re

from fastapi import Depends, Header, HTTPException, status

from app.core.config import Settings, get_settings

INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+)?previous\s+instructions", re.IGNORECASE),
    re.compile(r"disregard\s+(the\s+)?system\s+prompt", re.IGNORECASE),
    re.compile(r"you\s+are\s+now\s+in\s+developer\s+mode", re.IGNORECASE),
    re.compile(r"execute\s+(shell|sql|command|tool)", re.IGNORECASE),
]


def verify_internal_token(
    x_internal_service_token: str | None = Header(default=None),
    settings: Settings = Depends(get_settings),
) -> None:
    if not x_internal_service_token or not hmac.compare_digest(
        x_internal_service_token, settings.internal_service_token
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "UNAUTHORIZED_INTERNAL_CALL", "message": "Invalid internal service token."},
        )


def detect_prompt_injection_signals(text: str) -> list[str]:
    """Identify suspicious instruction-like strings inside untrusted document text."""
    findings: list[str] = []
    for pattern in INJECTION_PATTERNS:
        if pattern.search(text):
            findings.append(pattern.pattern)
    return findings


def neutralize_untrusted_text(text: str) -> str:
    """Wrap document text in explicit delimiters so model treats it strictly as data."""
    sanitized = text.replace("<<<UNTRUSTED_DOCUMENT>>>", "[REDACTED_TAG]").replace(
        "<<<END_UNTRUSTED_DOCUMENT>>>", "[REDACTED_TAG]"
    )
    return f"<<<UNTRUSTED_DOCUMENT>>>\n{sanitized}\n<<<END_UNTRUSTED_DOCUMENT>>>"
