from typing import Literal

from pydantic import BaseModel, Field


class BoundingBox(BaseModel):
    x: float
    y: float
    width: float
    height: float


class InvoiceLineItem(BaseModel):
    description: str | None = None
    quantity: float | None = None
    unitPrice: float | None = None
    amount: float | None = None
    taxRate: float | None = None
    hsnSacCode: str | None = None


class InvoiceVendor(BaseModel):
    name: str | None = None
    gstin: str | None = None
    address: str | None = None
    email: str | None = None
    phone: str | None = None


class InvoiceTaxDetails(BaseModel):
    cgst: float | None = None
    sgst: float | None = None
    igst: float | None = None
    totalTax: float | None = None
    taxRatePercent: float | None = None


class InvoicePaymentDetails(BaseModel):
    bankName: str | None = None
    accountNumberMasked: str | None = None
    ifscOrRouting: str | None = None
    upiId: str | None = None
    paymentTerms: str | None = None


class InvoicePayload(BaseModel):
    documentType: Literal["invoice", "unknown"] = "invoice"
    invoiceNumber: str | None = None
    vendor: InvoiceVendor = Field(default_factory=InvoiceVendor)
    invoiceDate: str | None = None
    dueDate: str | None = None
    currency: str | None = None
    subtotal: float | None = None
    tax: float | None = None
    taxDetails: InvoiceTaxDetails | None = None
    total: float | None = None
    lineItems: list[InvoiceLineItem] = Field(default_factory=list)
    paymentDetails: InvoicePaymentDetails | None = None
    notes: str | None = None


class FieldEvidence(BaseModel):
    fieldPath: str
    fieldValue: str | None = None
    valueType: Literal["STRING", "NUMBER", "DATE", "CURRENCY", "JSON", "NULL"] = "STRING"
    isUncertain: bool = False
    confidenceScore: float | None = Field(default=None, ge=0.0, le=1.0)
    confidenceNote: str = "unknown"
    sourcePage: int | None = Field(default=None, ge=1)
    supportingText: str | None = None
    boundingBox: BoundingBox | None = None


class OcrPageText(BaseModel):
    pageNumber: int = Field(ge=1)
    text: str
    method: Literal["pdf_text", "tesseract_ocr", "none"]


class ProcessInvoiceResponse(BaseModel):
    classification: Literal["invoice", "unknown"]
    classificationReason: str
    provider: str
    modelName: str
    extractionMethod: Literal["gemini_multimodal", "gemini_ocr_assisted", "ocr_only_incomplete"]
    ocrUsed: bool
    pageCount: int = Field(ge=1)
    promptInjectionSignals: list[str] = Field(default_factory=list)
    payload: InvoicePayload
    evidence: list[FieldEvidence] = Field(default_factory=list)
    ocrPages: list[OcrPageText] = Field(default_factory=list)
    processingDurationMs: int = Field(ge=0)


class EmbedRequest(BaseModel):
    texts: list[str] = Field(min_length=1, max_length=50)


class EmbedResponse(BaseModel):
    provider: str
    modelName: str
    dimensions: int
    embeddings: list[list[float]]


class RagContextChunk(BaseModel):
    documentId: str
    documentTitle: str
    pageNumber: int | None = None
    content: str


class RagAnswerRequest(BaseModel):
    question: str = Field(min_length=3, max_length=1000)
    chunks: list[RagContextChunk] = Field(min_length=1, max_length=20)


class RagCitation(BaseModel):
    documentId: str
    documentTitle: str
    pageNumber: int | None = None
    excerpt: str


class RagAnswerResponse(BaseModel):
    answer: str
    citations: list[RagCitation]
    provider: str
    modelName: str
