# ADR-004: Gemini Primary Multimodal Extraction + Tesseract Fallback + Deterministic Validation

- **Status:** Accepted (Phase 0)
- **Date:** 2026-12-20

## Context
Invoices arrive as both native digital PDFs and noisy scanned images. Relying purely on regex/Tesseract breaks on varied layouts, while blindly trusting an LLM creates silent arithmetic hallucinations.

## Decision
1. Use **Google Gemini API** behind a modular `AIProvider` interface with schema-constrained structured JSON output as the primary extractor.
2. Integrate **Tesseract OCR** (plus PDF text/image inspection) as a local text extraction option and fallback/cross-check.
3. Run a **deterministic backend Validation Engine** in `apps/api` (checking `subtotal + tax == total`, line-item sums, dates, currency, GSTIN format, and duplicate invoice numbers) to decide whether human review is mandatory.

## Alternatives Considered
1. **OCR + Regex Templates Only:** Brittle across new vendor invoice formats.
2. **Pure LLM Without Validation:** Unreliable for financial amounts and impossible to audit safely.

## Consequences & Trade-offs
- **Pros:** Handles diverse invoice layouts, stays testable without paid APIs when testing deterministic validation/OCR layers, and catches AI math errors before approval.
- **Cons:** Gemini API incurs usage quotas/costs and requires clear error handling when credentials or quotas are unavailable.
