"""Synthetic evaluation runner for DocuMind AI invoice extraction.

Usage:
    python -m app.evaluation.evaluator
Requires GEMINI_API_KEY in environment to benchmark live Gemini extraction against
app/evaluation/dataset.json. Never fabricates scores when API key is missing.
"""

import asyncio
import json
import time
from dataclasses import dataclass
from pathlib import Path

import pymupdf

from app.core.config import get_settings
from app.pipelines.document_pipeline import process_invoice_pipeline
from app.providers.base import AIProvider, AIProviderError
from app.providers.gemini_provider import GeminiProvider
from app.schemas.invoice import InvoicePayload


@dataclass
class EvaluationReport:
    total_samples: int
    failed_extractions: int
    exact_string_matches: int
    total_string_checks: int
    numeric_matches: int
    total_numeric_checks: int
    missing_field_errors: int
    incorrect_field_errors: int
    average_latency_ms: float
    limitations: list[str]

    @property
    def field_exact_match_rate(self) -> float:
        total = self.total_string_checks + self.total_numeric_checks
        if total == 0:
            return 0.0
        return round((self.exact_string_matches + self.numeric_matches) / total, 4)

    @property
    def numeric_accuracy(self) -> float:
        if self.total_numeric_checks == 0:
            return 0.0
        return round(self.numeric_matches / self.total_numeric_checks, 4)


def _render_text_as_pdf_bytes(text: str) -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((50, 60), text, fontsize=11)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def score_prediction(expected: dict, actual: InvoicePayload) -> dict[str, int]:
    actual_map = {
        "invoiceNumber": actual.invoiceNumber,
        "vendorName": actual.vendor.name,
        "gstin": actual.vendor.gstin,
        "invoiceDate": actual.invoiceDate,
        "dueDate": actual.dueDate,
        "currency": actual.currency,
        "subtotal": actual.subtotal,
        "tax": actual.tax,
        "total": actual.total,
    }
    string_fields = ("invoiceNumber", "vendorName", "gstin", "invoiceDate", "dueDate", "currency")
    numeric_fields = ("subtotal", "tax", "total")

    stats = {
        "exact_string_matches": 0,
        "total_string_checks": len(string_fields),
        "numeric_matches": 0,
        "total_numeric_checks": len(numeric_fields),
        "missing_field_errors": 0,
        "incorrect_field_errors": 0,
    }

    for f in string_fields:
        exp_val = expected.get(f)
        act_val = actual_map.get(f)
        if exp_val == act_val:
            stats["exact_string_matches"] += 1
        elif exp_val is not None and act_val is None:
            stats["missing_field_errors"] += 1
        else:
            stats["incorrect_field_errors"] += 1

    for f in numeric_fields:
        exp_val = expected.get(f)
        act_val = actual_map.get(f)
        if exp_val is None and act_val is None:
            stats["numeric_matches"] += 1
        elif exp_val is not None and act_val is not None and abs(float(exp_val) - float(act_val)) <= 0.01:
            stats["numeric_matches"] += 1
        elif exp_val is not None and act_val is None:
            stats["missing_field_errors"] += 1
        else:
            stats["incorrect_field_errors"] += 1

    return stats


async def run_evaluation(provider: AIProvider | None = None) -> EvaluationReport:
    settings = get_settings()
    active_provider = provider or GeminiProvider(settings)
    dataset_path = Path(__file__).with_name("dataset.json")
    samples = json.loads(dataset_path.read_text(encoding="utf-8"))

    failed = 0
    exact_str = 0
    total_str = 0
    num_match = 0
    total_num = 0
    missing_errs = 0
    incorrect_errs = 0
    latencies: list[float] = []

    for sample in samples:
        pdf_bytes = _render_text_as_pdf_bytes(sample["rawText"])
        t0 = time.perf_counter()
        try:
            res = await process_invoice_pipeline(
                file_bytes=pdf_bytes,
                mime_type="application/pdf",
                provider=active_provider,
                settings=settings,
            )
            latencies.append((time.perf_counter() - t0) * 1000)
            s = score_prediction(sample["expected"], res.payload)
            exact_str += s["exact_string_matches"]
            total_str += s["total_string_checks"]
            num_match += s["numeric_matches"]
            total_num += s["total_numeric_checks"]
            missing_errs += s["missing_field_errors"]
            incorrect_errs += s["incorrect_field_errors"]
        except AIProviderError:
            failed += 1

    avg_lat = round(sum(latencies) / len(latencies), 2) if latencies else 0.0
    return EvaluationReport(
        total_samples=len(samples),
        failed_extractions=failed,
        exact_string_matches=exact_str,
        total_string_checks=total_str,
        numeric_matches=num_match,
        total_numeric_checks=total_num,
        missing_field_errors=missing_errs,
        incorrect_field_errors=incorrect_errs,
        average_latency_ms=avg_lat,
        limitations=[
            "Dataset is synthetic and small (3 samples); real-world scanned PDFs with skewed layouts, stamps, and multi-page tables are not represented.",
            "PDF rendering uses clean embedded fonts via PyMuPDF; OCR degradation under low DPI is not exercised in this script.",
        ],
    )


if __name__ == "__main__":
    report = asyncio.run(run_evaluation())
    print(json.dumps(report.__dict__, indent=2))
