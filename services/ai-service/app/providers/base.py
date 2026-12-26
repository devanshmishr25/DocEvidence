from abc import ABC, abstractmethod
from dataclasses import dataclass

from app.schemas.invoice import FieldEvidence, InvoicePayload, RagAnswerResponse, RagContextChunk


class AIProviderError(Exception):
    def __init__(
        self,
        message: str,
        *,
        code: str = "AI_PROVIDER_ERROR",
        status_code: int = 502,
        retryable: bool = False,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code
        self.retryable = retryable


@dataclass
class ProviderExtractionResult:
    classification: str
    classification_reason: str
    payload: InvoicePayload
    evidence: list[FieldEvidence]
    provider: str
    model_name: str


class AIProvider(ABC):
    @property
    @abstractmethod
    def name(self) -> str:
        ...

    @property
    @abstractmethod
    def is_configured(self) -> bool:
        ...

    @abstractmethod
    async def extract_invoice(
        self,
        *,
        file_bytes: bytes,
        mime_type: str,
        ocr_text: str | None = None,
    ) -> ProviderExtractionResult:
        ...

    @abstractmethod
    async def embed_texts(self, texts: list[str]) -> tuple[list[list[float]], str]:
        ...

    @abstractmethod
    async def answer_question(
        self, *, question: str, chunks: list[RagContextChunk]
    ) -> RagAnswerResponse:
        ...
