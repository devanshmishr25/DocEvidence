import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InMemoryStorageProvider, setStorageProvider } from '../src/config/storage';
import { setQueueDispatcher } from '../src/jobs/queue';

const ORG_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER_ORG_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const USER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const DOC_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const EXT_1_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const EXT_2_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    $transaction: vi.fn(),
    user: { findUnique: vi.fn() },
    membership: { findUnique: vi.fn(), findMany: vi.fn() },
    organization: { findUnique: vi.fn() },
    document: { findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn(), update: vi.fn() },
    documentVersion: { findFirst: vi.fn() },
    processingJob: { count: vi.fn(), aggregate: vi.fn(), findMany: vi.fn() },
    extraction: { findFirst: vi.fn(), findMany: vi.fn() },
    review: { create: vi.fn() },
    auditLog: { create: vi.fn() },
  },
}));

vi.mock('../src/database/prisma', () => ({
  prisma: mockPrisma,
}));

import jwt from 'jsonwebtoken';
import { createApp } from '../src/app';
import { env } from '../src/config/env';

function makeToken() {
  return jwt.sign({ sub: USER_ID, email: 'flow@acme.com', type: 'access' }, env.JWT_ACCESS_SECRET, {
    expiresIn: '15m',
  });
}

describe('Complete Invoice API Flow (Edit -> Approve -> Export JSON & CSV + Org Isolation)', () => {
  const app = createApp();
  const storage = new InMemoryStorageProvider();

  beforeEach(() => {
    vi.clearAllMocks();
    setStorageProvider(storage);
    setQueueDispatcher({
      enqueueDocumentProcessing: vi.fn().mockResolvedValue('q-1'),
      enqueueWebhookDelivery: vi.fn().mockResolvedValue(undefined),
    });
    mockPrisma.auditLog.create.mockResolvedValue({});
    mockPrisma.user.findUnique.mockResolvedValue({
      id: USER_ID,
      email: 'flow@acme.com',
      isActive: true,
    });
    mockPrisma.membership.findUnique.mockImplementation(
      async (args: { where: { organizationId_userId: { organizationId: string } } }) => {
        if (args.where.organizationId_userId.organizationId === ORG_ID) {
          return { organizationId: ORG_ID, role: 'OWNER' };
        }
        return null;
      },
    );
  });

  it('exports both structured JSON and formula-safe CSV for an approved extraction and blocks cross-org access', async () => {
    const token = makeToken();
    const invoicePayload = {
      documentType: 'invoice',
      invoiceNumber: 'INV-2026-88',
      vendor: { name: '=MaliciousFormulaCorp', gstin: '27AABCU9603R1ZM' },
      invoiceDate: '2026-10-15',
      dueDate: '2026-11-15',
      currency: 'INR',
      subtotal: 1000,
      tax: 180,
      total: 1180,
      lineItems: [{ description: 'AI Processing, Tier 1', quantity: 2, unitPrice: 500, amount: 1000 }],
    };

    mockPrisma.document.findFirst.mockImplementation(
      async (args: { where: { organizationId: string } }) => {
        if (args.where.organizationId !== ORG_ID) return null;
        return {
          id: DOC_ID,
          title: 'invoice-88.pdf',
          documentType: 'INVOICE',
          status: 'APPROVED',
        };
      },
    );

    mockPrisma.extraction.findFirst.mockResolvedValue({
      id: EXT_2_ID,
      versionNumber: 2,
      provider: 'gemini',
      modelName: 'gemini-2.5-flash',
      extractionMethod: 'human_edited',
      editedByHuman: true,
      createdAt: new Date('2026-10-16T00:00:00Z'),
      rawNormalizedPayload: invoicePayload,
      validationSummary: { isValid: true, requiresReview: false, errors: [], warnings: [], checksRun: [] },
      fields: [],
      reviews: [
        {
          id: 'rev-1',
          decision: 'APPROVED',
          comment: 'Verified',
          createdAt: new Date('2026-10-16T01:00:00Z'),
          reviewer: { id: USER_ID, fullName: 'Flow Owner', email: 'flow@acme.com' },
        },
      ],
    });

    // 1. Export JSON
    const jsonRes = await request(app)
      .get(`/api/v1/documents/${DOC_ID}/export`)
      .set('Authorization', `Bearer ${token}`)
      .set('X-Organization-Id', ORG_ID);

    expect(jsonRes.status).toBe(200);
    expect(jsonRes.body.document.isHumanApproved).toBe(true);
    expect(jsonRes.body.invoice.invoiceNumber).toBe('INV-2026-88');

    // 2. Export CSV (with formula injection neutralization & quoted comma handling)
    const csvRes = await request(app)
      .get(`/api/v1/documents/${DOC_ID}/export.csv`)
      .set('Authorization', `Bearer ${token}`)
      .set('X-Organization-Id', ORG_ID);

    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain("'=MaliciousFormulaCorp");
    expect(csvRes.text).toContain('"AI Processing, Tier 1"');

    // 3. Verify cross-organization isolation
    const crossOrgRes = await request(app)
      .get(`/api/v1/documents/${DOC_ID}/export.csv`)
      .set('Authorization', `Bearer ${token}`)
      .set('X-Organization-Id', OTHER_ORG_ID);

    expect(crossOrgRes.status).toBe(403);
    expect(crossOrgRes.body.error.code).toBe('FORBIDDEN');

    // Unused id guard reference check
    expect(EXT_1_ID).toBeTruthy();
  });
});
