from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from app.core.config import Settings, get_settings
from app.core.security import verify_internal_token
from app.ocr.tesseract_ocr import is_tesseract_available
from app.pipelines.document_pipeline import process_invoice_pipeline
from app.providers.base import AIProvider, AIProviderError
from app.providers.gemini_provider import GeminiProvider
from app.schemas.invoice import (
    EmbedRequest,
    EmbedResponse,
    ProcessInvoiceResponse,
    RagAnswerRequest,
    RagAnswerResponse,
)

router = APIRouter()

ALLOWED_MIME_TYPES = {"application/pdf", "image/png", "image/jpeg"}


def get_ai_provider(settings: Settings = Depends(get_settings)) -> AIProvider:
    return GeminiProvider(settings)


@router.get("/health")
async def health(
    settings: Settings = Depends(get_settings),
    provider: AIProvider = Depends(get_ai_provider),
) -> dict[str, object]:
    return {
        "status": "ok",
        "service": settings.app_name,
        "provider": provider.name,
        "providerConfigured": provider.is_configured,
        "tesseractAvailable": is_tesseract_available(settings.tesseract_cmd),
    }


@router.post(
    "/v1/process-invoice",
    response_model=ProcessInvoiceResponse,
    dependencies=[Depends(verify_internal_token)],
)
async def process_invoice(
    file: UploadFile = File(...),
    settings: Settings = Depends(get_settings),
    provider: AIProvider = Depends(get_ai_provider),
) -> ProcessInvoiceResponse:
    content_type = (file.content_type or "").lower()
    if content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "UNSUPPORTED_MEDIA_TYPE", "message": f"Unsupported file type: {content_type}"},
        )

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "EMPTY_FILE", "message": "Uploaded file is empty."},
        )
    if len(file_bytes) > settings.max_file_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail={"code": "FILE_TOO_LARGE", "message": "File exceeds maximum allowed size."},
        )

    try:
        return await process_invoice_pipeline(
            file_bytes=file_bytes,
            mime_type=content_type,
            provider=provider,
            settings=settings,
        )
    except AIProviderError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": exc.message, "retryable": exc.retryable},
        ) from exc


@router.post(
    "/v1/embed",
    response_model=EmbedResponse,
    dependencies=[Depends(verify_internal_token)],
)
async def embed_texts(
    body: EmbedRequest,
    provider: AIProvider = Depends(get_ai_provider),
) -> EmbedResponse:
    try:
        vectors, model_name = await provider.embed_texts(body.texts)
    except AIProviderError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": exc.message, "retryable": exc.retryable},
        ) from exc

    dims = len(vectors[0]) if vectors else 0
    return EmbedResponse(
        provider=provider.name,
        modelName=model_name,
        dimensions=dims,
        embeddings=vectors,
    )


@router.post(
    "/v1/rag/answer",
    response_model=RagAnswerResponse,
    dependencies=[Depends(verify_internal_token)],
)
async def rag_answer(
    body: RagAnswerRequest,
    provider: AIProvider = Depends(get_ai_provider),
) -> RagAnswerResponse:
    try:
        return await provider.answer_question(question=body.question, chunks=body.chunks)
    except AIProviderError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": exc.message, "retryable": exc.retryable},
        ) from exc
