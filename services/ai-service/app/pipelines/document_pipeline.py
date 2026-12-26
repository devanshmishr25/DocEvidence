import time

from app.classification.classifier import precheck_document_text
from app.core.config import Settings
from app.core.logging import logger
from app.core.security import detect_prompt_injection_signals
from app.extraction.invoice_extractor import run_invoice_extraction
from app.ocr.tesseract_ocr import extract_document_text
from app.providers.base import AIProvider
from app.schemas.invoice import ProcessInvoiceResponse
from app.validation.structural import sanitize_invoice_payload


async def process_invoice_pipeline(
    *,
    file_bytes: bytes,
    mime_type: str,
    provider: AIProvider,
    settings: Settings,
) -> ProcessInvoiceResponse:
    start_ms = time.perf_counter()

    # 1. Local text / OCR extraction (safe, deterministic pre-pass)
    ocr_result = extract_document_text(
        file_bytes=file_bytes,
        mime_type=mime_type,
        tesseract_cmd=settings.tesseract_cmd,
    )
    combined_text = ocr_result.combined_text

    # 2. Prompt injection signal scan on untrusted text
    injection_signals = detect_prompt_injection_signals(combined_text)
    if injection_signals:
        logger.warning(f"Detected prompt injection patterns in document text: {injection_signals}")

    # 3. Heuristic classification precheck (logged for observability)
    precheck = precheck_document_text(combined_text)
    logger.info(f"Precheck likely_invoice={precheck.likely_invoice} reason={precheck.reason}")

    # 4. AI Extraction via configured provider (fails explicitly if unconfigured/rate-limited)
    ai_result = await run_invoice_extraction(
        provider=provider,
        file_bytes=file_bytes,
        mime_type=mime_type,
        ocr_text=combined_text,
    )

    clean_payload = sanitize_invoice_payload(ai_result.payload)
    duration_ms = int((time.perf_counter() - start_ms) * 1000)

    extraction_method = (
        "gemini_ocr_assisted" if ocr_result.ocr_used or bool(combined_text.strip()) else "gemini_multimodal"
    )

    return ProcessInvoiceResponse(
        classification="invoice" if ai_result.classification == "invoice" else "unknown",
        classificationReason=ai_result.classification_reason,
        provider=ai_result.provider,
        modelName=ai_result.model_name,
        extractionMethod=extraction_method,
        ocrUsed=ocr_result.ocr_used,
        pageCount=ocr_result.page_count,
        promptInjectionSignals=injection_signals,
        payload=clean_payload,
        evidence=ai_result.evidence,
        ocrPages=ocr_result.pages,
        processingDurationMs=duration_ms,
    )
