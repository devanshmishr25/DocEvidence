import re
from dataclasses import dataclass

INVOICE_KEYWORDS = (
    "invoice",
    "tax invoice",
    "bill to",
    "subtotal",
    "total",
    "gstin",
    "amount due",
    "qty",
    "unit price",
)


@dataclass
class ClassificationPrecheck:
    likely_invoice: bool
    matched_keywords: list[str]
    reason: str


def precheck_document_text(text: str) -> ClassificationPrecheck:
    """Fast heuristic pre-check over OCR/PDF text; multimodal AI makes final determination."""
    lower = text.lower()
    matched = [kw for kw in INVOICE_KEYWORDS if re.search(rf"\b{re.escape(kw)}\b", lower)]
    if len(matched) >= 2:
        return ClassificationPrecheck(
            likely_invoice=True,
            matched_keywords=matched,
            reason=f"Matched invoice keywords: {', '.join(matched[:5])}",
        )
    return ClassificationPrecheck(
        likely_invoice=False,
        matched_keywords=matched,
        reason="Insufficient text keywords; delegating visual classification to multimodal AI.",
    )
