from app.providers.base import AIProvider, ProviderExtractionResult
from app.schemas.invoice import FieldEvidence, InvoicePayload


def normalize_and_enrich_evidence(
    payload: InvoicePayload,
    evidence: list[FieldEvidence],
    ocr_text: str,
) -> list[FieldEvidence]:
    """Ensure top-level extracted fields have honest evidence entries without fabricating confidence."""
    by_path = {e.fieldPath: e for e in evidence}
    top_fields: list[tuple[str, str | None, str]] = [
        ("invoiceNumber", payload.invoiceNumber, "STRING"),
        ("vendor.name", payload.vendor.name, "STRING"),
        ("vendor.gstin", payload.vendor.gstin, "STRING"),
        ("invoiceDate", payload.invoiceDate, "DATE"),
        ("dueDate", payload.dueDate, "DATE"),
        ("currency", payload.currency, "CURRENCY"),
        ("subtotal", str(payload.subtotal) if payload.subtotal is not None else None, "NUMBER"),
        ("tax", str(payload.tax) if payload.tax is not None else None, "NUMBER"),
        ("total", str(payload.total) if payload.total is not None else None, "NUMBER"),
    ]
    normalized: list[FieldEvidence] = list(evidence)

    for path, val, val_type in top_fields:
        if path in by_path:
            continue
        is_missing = val is None
        supporting = None
        if val and ocr_text and val.lower() in ocr_text.lower():
            idx = ocr_text.lower().find(val.lower())
            start = max(0, idx - 30)
            end = min(len(ocr_text), idx + len(val) + 30)
            supporting = ocr_text[start:end].strip()

        normalized.append(
            FieldEvidence(
                fieldPath=path,
                fieldValue=val,
                valueType="NULL" if is_missing else val_type,  # type: ignore[arg-type]
                isUncertain=is_missing,
                confidenceScore=None,
                confidenceNote="missing_in_document" if is_missing else "unknown",
                sourcePage=1 if not is_missing else None,
                supportingText=supporting,
            )
        )
    return normalized


async def run_invoice_extraction(
    *,
    provider: AIProvider,
    file_bytes: bytes,
    mime_type: str,
    ocr_text: str,
) -> ProviderExtractionResult:
    result = await provider.extract_invoice(
        file_bytes=file_bytes,
        mime_type=mime_type,
        ocr_text=ocr_text or None,
    )
    result.evidence = normalize_and_enrich_evidence(result.payload, result.evidence, ocr_text)
    return result
