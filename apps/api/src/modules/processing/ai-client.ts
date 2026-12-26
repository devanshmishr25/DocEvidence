import { InvoicePayloadSchema, type FieldEvidence, type InvoicePayload } from '@documind/contracts';
import { env } from '../../config/env';

export interface AiProcessResponse {
  classification: 'invoice' | 'unknown';
  classificationReason: string;
  provider: string;
  modelName: string;
  extractionMethod: string;
  ocrUsed: boolean;
  pageCount: number;
  promptInjectionSignals: string[];
  payload: InvoicePayload;
  evidence: FieldEvidence[];
  ocrPages: Array<{ pageNumber: number; text: string; method: string }>;
  processingDurationMs: number;
}

export class AiServiceClientError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly code: string,
    public readonly retryable: boolean,
  ) {
    super(message);
  }
}

export class AiServiceClient {
  async processInvoice(params: {
    buffer: Buffer;
    mimeType: string;
    filename: string;
  }): Promise<AiProcessResponse> {
    const form = new FormData();
    const blob = new Blob([new Uint8Array(params.buffer)], { type: params.mimeType });
    form.append('file', blob, params.filename);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), env.AI_SERVICE_TIMEOUT_MS);

    try {
      const response = await fetch(`${env.AI_SERVICE_URL}/v1/process-invoice`, {
        method: 'POST',
        headers: {
          'X-Internal-Service-Token': env.INTERNAL_SERVICE_TOKEN,
        },
        body: form,
        signal: controller.signal,
      });

      const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      if (!response.ok) {
        const detail = (body.detail as Record<string, unknown> | undefined) ?? body;
        throw new AiServiceClientError(
          String(detail.message ?? `AI service returned status ${response.status}`),
          response.status,
          String(detail.code ?? 'AI_SERVICE_ERROR'),
          Boolean(detail.retryable ?? response.status >= 500),
        );
      }

      const validatedPayload = InvoicePayloadSchema.parse(body.payload);
      return {
        ...(body as Omit<AiProcessResponse, 'payload'>),
        payload: validatedPayload,
      };
    } catch (err) {
      if (err instanceof AiServiceClientError) throw err;
      const msg = err instanceof Error ? err.message : 'Failed to reach AI service';
      throw new AiServiceClientError(msg, 503, 'AI_SERVICE_UNREACHABLE', true);
    } finally {
      clearTimeout(timeout);
    }
  }

  async embedTexts(texts: string[]): Promise<number[][]> {
    const response = await fetch(`${env.AI_SERVICE_URL}/v1/embed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Service-Token': env.INTERNAL_SERVICE_TOKEN,
      },
      body: JSON.stringify({ texts }),
    });
    const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      const detail = (body.detail as Record<string, unknown> | undefined) ?? body;
      throw new AiServiceClientError(
        String(detail.message ?? 'Failed to embed texts'),
        response.status,
        String(detail.code ?? 'AI_EMBED_ERROR'),
        Boolean(detail.retryable ?? false),
      );
    }
    return body.embeddings as number[][];
  }

  async answerQuestion(params: {
    question: string;
    chunks: Array<{
      documentId: string;
      documentTitle: string;
      pageNumber: number | null;
      content: string;
    }>;
  }): Promise<{
    answer: string;
    citations: Array<{
      documentId: string;
      documentTitle: string;
      pageNumber: number | null;
      excerpt: string;
    }>;
    provider: string;
    modelName: string;
  }> {
    const response = await fetch(`${env.AI_SERVICE_URL}/v1/rag/answer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Service-Token': env.INTERNAL_SERVICE_TOKEN,
      },
      body: JSON.stringify(params),
    });
    const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      const detail = (body.detail as Record<string, unknown> | undefined) ?? body;
      throw new AiServiceClientError(
        String(detail.message ?? 'Failed to answer question'),
        response.status,
        String(detail.code ?? 'AI_RAG_ERROR'),
        Boolean(detail.retryable ?? false),
      );
    }
    return body as {
      answer: string;
      citations: Array<{
        documentId: string;
        documentTitle: string;
        pageNumber: number | null;
        excerpt: string;
      }>;
      provider: string;
      modelName: string;
    };
  }

  async healthCheck(): Promise<{ ok: boolean; details?: Record<string, unknown> }> {
    try {
      const res = await fetch(`${env.AI_SERVICE_URL}/health`, {
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) return { ok: false };
      const details = (await res.json()) as Record<string, unknown>;
      return { ok: true, details };
    } catch {
      return { ok: false };
    }
  }
}

let activeAiClient = new AiServiceClient();

export function getAiServiceClient(): AiServiceClient {
  return activeAiClient;
}

export function setAiServiceClient(client: AiServiceClient): void {
  activeAiClient = client;
}
