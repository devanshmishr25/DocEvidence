import { describe, expect, it, vi, beforeEach } from 'vitest';
import { InMemoryStorageProvider, setStorageProvider } from '../src/config/storage';
import { setQueueDispatcher } from '../src/jobs/queue';
import { setAiServiceClient, AiServiceClient } from '../src/modules/processing/ai-client';

const { mockPrisma } = vi.hoisted(() => {
  const txMock = {
    documentVersion: { update: vi.fn() },
    extraction: { updateMany: vi.fn(), create: vi.fn(), findUniqueOrThrow: vi.fn() },
    extractedField: { createMany: vi.fn() },
    document: { update: vi.fn() },
    processingJob: { update: vi.fn() },
    documentChunk: { deleteMany: vi.fn(), createMany: vi.fn() },
  };
  return {
    mockPrisma: {
      $transaction: vi.fn(async (cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock)),
      __tx: txMock,
      processingJob: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      extraction: {
        findFirst: vi.fn(),
      },
      documentChunk: {
        findMany: vi.fn(),
      },
      webhookEndpoint: {
        findMany: vi.fn(),
      },
    },
  };
});

vi.mock('../src/database/prisma', () => ({
  prisma: mockPrisma,
}));

import { ProcessingService } from '../src/modules/processing/processing.service';

describe('ProcessingService.executeProcessingJob', () => {
  const storage = new InMemoryStorageProvider();

  beforeEach(async () => {
    vi.clearAllMocks();
    setStorageProvider(storage);
    await storage.putObject({
      key: 'orgs/org1/docs/doc1/ver1.pdf',
      body: Buffer.from('%PDF-1.7 test'),
      contentType: 'application/pdf',
    });
    setQueueDispatcher({
      enqueueDocumentProcessing: vi.fn().mockResolvedValue('job-1'),
      enqueueWebhookDelivery: vi.fn().mockResolvedValue(undefined),
    });
    mockPrisma.webhookEndpoint.findMany.mockResolvedValue([]);
    mockPrisma.documentChunk.findMany.mockResolvedValue([]);
  });

  it('routes mathematically mismatched AI extractions to REVIEW_REQUIRED', async () => {
    mockPrisma.processingJob.findUnique.mockResolvedValue({
      id: 'job-1',
      organizationId: 'org-1',
      documentId: 'doc-1',
      documentVersionId: 'ver-1',
      extraction: null,
      document: { id: 'doc-1' },
      documentVersion: {
        id: 'ver-1',
        storageKey: 'orgs/org1/docs/doc1/ver1.pdf',
        mimeType: 'application/pdf',
        originalFilename: 'inv.pdf',
      },
    });
    mockPrisma.extraction.findFirst.mockResolvedValue(null);
    mockPrisma.__tx.extraction.create.mockResolvedValue({ id: 'ext-1' });

    const fakeAiClient = {
      processInvoice: vi.fn().mockResolvedValue({
        classification: 'invoice',
        classificationReason: 'Invoice detected',
        provider: 'gemini',
        modelName: 'gemini-2.5-flash',
        extractionMethod: 'gemini_multimodal',
        ocrUsed: false,
        pageCount: 1,
        promptInjectionSignals: [],
        payload: {
          documentType: 'invoice',
          invoiceNumber: 'INV-500',
          vendor: { name: 'Mismatch Co', gstin: null },
          invoiceDate: '2026-10-01',
          currency: 'INR',
          subtotal: 1000,
          tax: 180,
          total: 9999, // mismatch!
          lineItems: [],
        },
        evidence: [],
        ocrPages: [{ pageNumber: 1, text: 'Invoice INV-500', method: 'pdf_text' }],
        processingDurationMs: 120,
      }),
      embedTexts: vi.fn().mockRejectedValue(new Error('No embed key')),
    } as unknown as AiServiceClient;

    setAiServiceClient(fakeAiClient);

    const service = new ProcessingService();
    await service.executeProcessingJob('job-1');

    expect(mockPrisma.__tx.document.update).toHaveBeenCalledWith({
      where: { id: 'doc-1' },
      data: { documentType: 'INVOICE', status: 'REVIEW_REQUIRED' },
    });
    expect(mockPrisma.__tx.processingJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'job-1' },
        data: expect.objectContaining({ status: 'REVIEW_REQUIRED' }),
      }),
    );
  });

  it('marks consistent invoice as COMPLETED (never auto-APPROVED)', async () => {
    mockPrisma.processingJob.findUnique.mockResolvedValue({
      id: 'job-2',
      organizationId: 'org-1',
      documentId: 'doc-2',
      documentVersionId: 'ver-2',
      extraction: null,
      document: { id: 'doc-2' },
      documentVersion: {
        id: 'ver-2',
        storageKey: 'orgs/org1/docs/doc1/ver1.pdf',
        mimeType: 'application/pdf',
        originalFilename: 'inv2.pdf',
      },
    });
    mockPrisma.extraction.findFirst.mockResolvedValue(null);
    mockPrisma.__tx.extraction.create.mockResolvedValue({ id: 'ext-2' });

    const fakeAiClient = {
      processInvoice: vi.fn().mockResolvedValue({
        classification: 'invoice',
        classificationReason: 'Invoice detected',
        provider: 'gemini',
        modelName: 'gemini-2.5-flash',
        extractionMethod: 'gemini_multimodal',
        ocrUsed: false,
        pageCount: 1,
        promptInjectionSignals: [],
        payload: {
          documentType: 'invoice',
          invoiceNumber: 'INV-501',
          vendor: { name: 'Valid Corp', gstin: null },
          invoiceDate: '2026-10-01',
          currency: 'INR',
          subtotal: 1000,
          tax: 180,
          total: 1180,
          lineItems: [{ description: 'Service', quantity: 1, unitPrice: 1000, amount: 1000 }],
        },
        evidence: [],
        ocrPages: [{ pageNumber: 1, text: 'Invoice INV-501', method: 'pdf_text' }],
        processingDurationMs: 110,
      }),
      embedTexts: vi.fn().mockRejectedValue(new Error('No embed key')),
    } as unknown as AiServiceClient;

    setAiServiceClient(fakeAiClient);

    const service = new ProcessingService();
    await service.executeProcessingJob('job-2');

    expect(mockPrisma.__tx.document.update).toHaveBeenCalledWith({
      where: { id: 'doc-2' },
      data: { documentType: 'INVOICE', status: 'COMPLETED' },
    });
  });
});
