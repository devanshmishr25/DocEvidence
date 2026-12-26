import io
import shutil
import subprocess
import tempfile
from dataclasses import dataclass

import pymupdf
from PIL import Image

from app.core.logging import logger
from app.schemas.invoice import OcrPageText


@dataclass
class OcrExtractionResult:
    page_count: int
    pages: list[OcrPageText]
    ocr_used: bool
    tesseract_available: bool

    @property
    def combined_text(self) -> str:
        return "\n\n".join(
            f"--- Page {p.pageNumber} ({p.method}) ---\n{p.text}"
            for p in self.pages
            if p.text.strip()
        )


def is_tesseract_available(tesseract_cmd: str = "tesseract") -> bool:
    return shutil.which(tesseract_cmd) is not None


def _run_tesseract_on_image_bytes(image_bytes: bytes, tesseract_cmd: str) -> str:
    if not is_tesseract_available(tesseract_cmd):
        return ""
    with tempfile.NamedTemporaryFile(suffix=".png", delete=True) as tmp:
        tmp.write(image_bytes)
        tmp.flush()
        try:
            proc = subprocess.run(
                [tesseract_cmd, tmp.name, "stdout", "--psm", "6"],
                capture_output=True,
                text=True,
                timeout=20,
                check=False,
            )
            if proc.returncode == 0:
                return proc.stdout.strip()
            logger.warning(f"Tesseract returned exit code {proc.returncode}: {proc.stderr.strip()}")
            return ""
        except Exception as exc:
            logger.warning(f"Tesseract execution failed: {exc}")
            return ""


def extract_document_text(
    *,
    file_bytes: bytes,
    mime_type: str,
    tesseract_cmd: str = "tesseract",
) -> OcrExtractionResult:
    """Extract embedded PDF text first; fall back to Tesseract OCR for scanned PDFs and images."""
    tess_ok = is_tesseract_available(tesseract_cmd)
    pages: list[OcrPageText] = []
    ocr_used = False

    if mime_type == "application/pdf":
        doc = pymupdf.open(stream=file_bytes, filetype="pdf")
        try:
            page_count = max(1, len(doc))
            for idx, page in enumerate(doc, start=1):
                embedded_text = (page.get_text("text") or "").strip()
                if len(embedded_text) >= 25:
                    pages.append(
                        OcrPageText(pageNumber=idx, text=embedded_text, method="pdf_text")
                    )
                else:
                    if tess_ok:
                        pix = page.get_pixmap(dpi=200)
                        ocr_text = _run_tesseract_on_image_bytes(pix.tobytes("png"), tesseract_cmd)
                        ocr_used = True
                        pages.append(
                            OcrPageText(
                                pageNumber=idx,
                                text=ocr_text,
                                method="tesseract_ocr" if ocr_text else "none",
                            )
                        )
                    else:
                        pages.append(
                            OcrPageText(pageNumber=idx, text=embedded_text, method="none")
                        )
            return OcrExtractionResult(
                page_count=page_count,
                pages=pages,
                ocr_used=ocr_used,
                tesseract_available=tess_ok,
            )
        finally:
            doc.close()

    # Raster image (PNG / JPEG)
    with Image.open(io.BytesIO(file_bytes)) as img:
        buf = io.BytesIO()
        img.convert("RGB").save(buf, format="PNG")
        png_bytes = buf.getvalue()

    if tess_ok:
        ocr_text = _run_tesseract_on_image_bytes(png_bytes, tesseract_cmd)
        ocr_used = True
        pages.append(
            OcrPageText(
                pageNumber=1,
                text=ocr_text,
                method="tesseract_ocr" if ocr_text else "none",
            )
        )
    else:
        pages.append(OcrPageText(pageNumber=1, text="", method="none"))

    return OcrExtractionResult(
        page_count=1,
        pages=pages,
        ocr_used=ocr_used,
        tesseract_available=tess_ok,
    )
