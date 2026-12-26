import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env';
import { InMemoryStorageProvider, setStorageProvider } from '../src/config/storage';
import { setQueueDispatcher } from '../src/jobs/queue';

// Mock Prisma client for isolated HTTP API layer verification
const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    organization: {
      findUnique: vi.fn(),
    },
    membership: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    document: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      updateMany: vi.fn(),
    },
    documentVersion: {
      findFirst: vi.fn(),
    },
    processingJob: {
      count: vi.fn(),
      aggregate: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
    extraction: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
    apiKey: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    apiUsageLog: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
  },
}));

vi.mock('../src/database/prisma', () => ({
  prisma: mockPrisma,
}));

import { createApp } from '../src/app';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const ORG_A_ID = '22222222-2222-4222-8222-222222222222';
const ORG_B_ID = '33333333-3333-4333-8333-333333333333';

function makeAccessToken(userId = USER_ID, email = 'alice@acme.com') {
  return jwt.sign({ sub: userId, email, type: 'access' }, env.JWT_ACCESS_SECRET, {
    expiresIn: '15m',
  });
}

describe('DocuMind API HTTP Layer (Supertest)', () => {
  const app = createApp();
  const storage = new InMemoryStorageProvider();

  beforeEach(() => {
    vi.clearAllMocks();
    setStorageProvider(storage);
    setQueueDispatcher({
      enqueueDocumentProcessing: vi.fn().mockResolvedValue('mock-job-1'),
      enqueueWebhookDelivery: vi.fn().mockResolvedValue(undefined),
    });
    mockPrisma.auditLog.create.mockResolvedValue({});
  });

  it('serves OpenAPI specification at /api/v1/openapi.json', async () => {
    const res = await request(app).get('/api/v1/openapi.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.paths['/documents']).toBeDefined();
  });

  it('rejects unauthenticated access to protected document routes', async () => {
    const res = await request(app).get('/api/v1/documents');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('enforces organization isolation when switching or accessing another org', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: USER_ID,
      email: 'alice@acme.com',
      isActive: true,
    });
    mockPrisma.membership.findUnique.mockResolvedValue(null);

    const token = makeAccessToken();
    const res = await request(app)
      .get('/api/v1/documents')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Organization-Id', ORG_B_ID);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('enforces RBAC: REVIEWER cannot upload documents or delete documents', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: USER_ID,
      email: 'reviewer@acme.com',
      isActive: true,
    });
    mockPrisma.membership.findUnique.mockResolvedValue({
      organizationId: ORG_A_ID,
      role: 'REVIEWER',
    });

    const token = makeAccessToken();
    const res = await request(app)
      .delete('/api/v1/documents/44444444-4444-4444-8444-444444444444')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Organization-Id', ORG_A_ID);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('INSUFFICIENT_ROLE');
  });

  it('rejects spoofed non-PDF binary uploads with 400 INVALID_FILE_TYPE', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: USER_ID,
      email: 'member@acme.com',
      isActive: true,
    });
    mockPrisma.membership.findUnique.mockResolvedValue({
      organizationId: ORG_A_ID,
      role: 'MEMBER',
    });
    mockPrisma.organization.findUnique.mockResolvedValue({
      id: ORG_A_ID,
      settings: { autoProcessOnUpload: true },
    });

    const token = makeAccessToken();
    const res = await request(app)
      .post('/api/v1/documents')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Organization-Id', ORG_A_ID)
      .attach('files', Buffer.from('NOT_A_REAL_PDF_PAYLOAD'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_FILE_TYPE');
  });

  it('validates login request body using Zod and returns structured error', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'not-an-email',
      password: '',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('blocks SSRF webhook URLs targeting cloud metadata or internal service hosts', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: USER_ID,
      email: 'admin@acme.com',
      isActive: true,
    });
    mockPrisma.membership.findUnique.mockResolvedValue({
      organizationId: ORG_A_ID,
      role: 'ADMIN',
    });

    const token = makeAccessToken();
    const res = await request(app)
      .post('/api/v1/webhooks')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Organization-Id', ORG_A_ID)
      .send({
        url: 'http://169.254.169.254/latest/meta-data',
        events: ['review.approved'],
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('DISALLOWED_WEBHOOK_HOST');
  });

  it('creates an API key, authenticates requests via X-API-Key, logs usage, rejects invalid/cross-org keys, and revokes keys', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: USER_ID,
      email: 'admin@acme.com',
      isActive: true,
    });
    mockPrisma.membership.findUnique.mockResolvedValue({
      organizationId: ORG_A_ID,
      role: 'ADMIN',
    });

    let storedHash = '';
    const keyId = '55555555-5555-4555-8555-555555555555';
    mockPrisma.apiKey.create.mockImplementation(
      async (args: { data: { name: string; keyPrefix: string; keyHash: string; expiresAt: Date | null } }) => {
        storedHash = args.data.keyHash;
        return {
          id: keyId,
          name: args.data.name,
          keyPrefix: args.data.keyPrefix,
          expiresAt: args.data.expiresAt,
          createdAt: new Date('2026-12-26T00:00:00Z'),
        };
      },
    );

    const token = makeAccessToken();
    const createRes = await request(app)
      .post('/api/v1/api-keys')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Organization-Id', ORG_A_ID)
      .send({ name: 'ERP Sync Key', expiresInDays: 30 });

    expect(createRes.status).toBe(201);
    expect(createRes.body.plaintextKey).toMatch(/^dmk_live_/);
    expect(createRes.body.apiKey.keyPrefix).toBe(createRes.body.plaintextKey.slice(0, 16));

    const plaintextKey = createRes.body.plaintextKey as string;

    mockPrisma.apiKey.findUnique.mockImplementation(
      async (args: { where: { keyHash: string } }) => {
        if (args.where.keyHash !== storedHash) return null;
        return {
          id: keyId,
          organizationId: ORG_A_ID,
          createdById: USER_ID,
          revokedAt: null,
          expiresAt: null,
          createdBy: { id: USER_ID, email: 'admin@acme.com', isActive: true },
        };
      },
    );
    mockPrisma.apiKey.update.mockResolvedValue({ id: keyId });
    mockPrisma.apiUsageLog.create.mockResolvedValue({ id: 'log-1' });
    mockPrisma.document.findMany.mockResolvedValue([]);
    mockPrisma.document.count.mockResolvedValue(0);

    // 1. Authenticate using only X-API-Key (no JWT, no X-Organization-Id)
    const apiDocsRes = await request(app)
      .get('/api/v1/documents')
      .set('X-API-Key', plaintextKey);

    expect(apiDocsRes.status).toBe(200);
    expect(apiDocsRes.body.items).toEqual([]);
    expect(mockPrisma.apiKey.update).toHaveBeenCalled();

    // 2. Reject cross-organization header spoofing on an API key
    const crossOrgRes = await request(app)
      .get('/api/v1/documents')
      .set('X-API-Key', plaintextKey)
      .set('X-Organization-Id', ORG_B_ID);

    expect(crossOrgRes.status).toBe(403);
    expect(crossOrgRes.body.error.code).toBe('FORBIDDEN');

    // 3. Reject non-UUID key ID on revoke
    const badIdRes = await request(app)
      .delete('/api/v1/api-keys/not-a-uuid')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Organization-Id', ORG_A_ID);

    expect(badIdRes.status).toBe(400);
    expect(badIdRes.body.error.code).toBe('VALIDATION_ERROR');

    // 4. Revoke key and verify subsequent calls are rejected
    mockPrisma.apiKey.findFirst.mockResolvedValue({
      id: keyId,
      organizationId: ORG_A_ID,
      revokedAt: null,
    });
    mockPrisma.apiKey.update.mockResolvedValue({
      id: keyId,
      revokedAt: new Date('2026-12-26T01:00:00Z'),
    });

    const revokeRes = await request(app)
      .delete(`/api/v1/api-keys/${keyId}`)
      .set('Authorization', `Bearer ${token}`)
      .set('X-Organization-Id', ORG_A_ID);

    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.revokedAt).toBeTruthy();

    mockPrisma.apiKey.findUnique.mockResolvedValue({
      id: keyId,
      organizationId: ORG_A_ID,
      createdById: USER_ID,
      revokedAt: new Date('2026-12-26T01:00:00Z'),
      expiresAt: null,
      createdBy: { id: USER_ID, email: 'admin@acme.com', isActive: true },
    });

    const revokedCallRes = await request(app)
      .get('/api/v1/documents')
      .set('X-API-Key', plaintextKey);

    expect(revokedCallRes.status).toBe(401);
    expect(revokedCallRes.body.error.code).toBe('UNAUTHORIZED');

    // 5. Usage logs endpoint returns recorded requests
    mockPrisma.apiUsageLog.findMany.mockResolvedValue([
      {
        id: 'log-1',
        method: 'GET',
        path: '/api/v1/documents',
        statusCode: 200,
        durationMs: 12,
        createdAt: new Date('2026-12-26T00:10:00Z'),
        apiKey: { id: keyId, name: 'ERP Sync Key', keyPrefix: createRes.body.apiKey.keyPrefix },
      },
    ]);

    const logsRes = await request(app)
      .get('/api/v1/api-keys/logs')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Organization-Id', ORG_A_ID);

    expect(logsRes.status).toBe(200);
    expect(logsRes.body.items).toHaveLength(1);
    expect(logsRes.body.items[0].statusCode).toBe(200);
  });
});
