from app.schemas.invoice import InvoicePayload


def sanitize_invoice_payload(payload: InvoicePayload) -> InvoicePayload:
    """Normalize whitespace and uppercase currency/GSTIN without altering numerical semantics."""
    if payload.invoiceNumber:
        payload.invoiceNumber = payload.invoiceNumber.strip()
    if payload.currency:
        payload.currency = payload.currency.strip().upper()
    if payload.vendor.name:
        payload.vendor.name = payload.vendor.name.strip()
    if payload.vendor.gstin:
        payload.vendor.gstin = payload.vendor.gstin.strip().upper()
    return payload
