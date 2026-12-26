import type {
  AuthResponse,
  CreateApiKeyInput,
  CreateOrganizationInput,
  CreateWebhookInput,
  InvoicePayload,
  InviteMemberInput,
  LoginInput,
  OrganizationRole,
  RegisterInput,
  SubmitReviewInput,
  UpdateOrganizationInput,
} from '@documind/contracts';
import { apiFetch, apiFetchBlob } from '../lib/api-client';

export const authApi = {
  register: (data: RegisterInput) =>
    apiFetch<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
      skipAuth: true,
    }),
  login: (data: LoginInput) =>
    apiFetch<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
      skipAuth: true,
    }),
  updateProfile: (fullName: string) =>
    apiFetch('/auth/me', { method: 'PATCH', body: JSON.stringify({ fullName }) }),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiFetch('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
};

export const orgApi = {
  list: () => apiFetch<{ items: Array<{ id: string; name: string; slug: string; role: OrganizationRole; settings: Record<string, unknown> }> }>('/organizations'),
  create: (data: CreateOrganizationInput) =>
    apiFetch<{ organization: { id: string; name: string; slug: string; role: OrganizationRole } }>(
      '/organizations',
      { method: 'POST', body: JSON.stringify(data) },
    ),
  getOne: (orgId: string) =>
    apiFetch<{ organization: { id: string; name: string; slug: string; settings: Record<string, unknown>; role: OrganizationRole } }>(
      `/organizations/${orgId}`,
    ),
  update: (orgId: string, data: UpdateOrganizationInput) =>
    apiFetch<{ organization: Record<string, unknown> }>(`/organizations/${orgId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  listMembers: (orgId: string) =>
    apiFetch<{ items: Array<{ id: string; userId: string; email: string; fullName: string; role: OrganizationRole; joinedAt: string }> }>(
      `/organizations/${orgId}/members`,
    ),
  addMember: (orgId: string, data: InviteMemberInput) =>
    apiFetch(`/organizations/${orgId}/members`, { method: 'POST', body: JSON.stringify(data) }),
  updateMemberRole: (orgId: string, memberId: string, role: 'ADMIN' | 'MEMBER' | 'REVIEWER') =>
    apiFetch(`/organizations/${orgId}/members/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  removeMember: (orgId: string, memberId: string) =>
    apiFetch(`/organizations/${orgId}/members/${memberId}`, { method: 'DELETE' }),
};

export const documentsApi = {
  upload: (files: File[]) => {
    const form = new FormData();
    files.forEach((f) => form.append('files', f));
    return apiFetch<{ documents: Array<{ documentId: string; title: string; status: string; duplicateWarning: { existingDocumentId: string; existingTitle: string } | null; processingJobId: string | null }> }>(
      '/documents',
      { method: 'POST', body: form },
    );
  },
  list: (params: { page?: number; limit?: number; search?: string; status?: string; documentType?: string }) => {
    const q = new URLSearchParams();
    if (params.page) q.set('page', String(params.page));
    if (params.limit) q.set('limit', String(params.limit));
    if (params.search) q.set('search', params.search);
    if (params.status) q.set('status', params.status);
    if (params.documentType) q.set('documentType', params.documentType);
    return apiFetch<{ items: Array<Record<string, unknown>>; pagination: { page: number; limit: number; total: number; totalPages: number } }>(
      `/documents?${q.toString()}`,
    );
  },
  getOne: (id: string) => apiFetch<{ document: Record<string, unknown> }>(`/documents/${id}`),
  previewBlob: (id: string) => apiFetchBlob(`/documents/${id}/preview`),
  downloadBlob: (id: string) => apiFetchBlob(`/documents/${id}/download`),
  delete: (id: string) => apiFetch(`/documents/${id}`, { method: 'DELETE' }),
  startProcess: (id: string) => apiFetch(`/documents/${id}/process`, { method: 'POST' }),
};

export const jobsApi = {
  list: (params: { page?: number; limit?: number; status?: string }) => {
    const q = new URLSearchParams();
    if (params.page) q.set('page', String(params.page));
    if (params.limit) q.set('limit', String(params.limit));
    if (params.status) q.set('status', params.status);
    return apiFetch<{ items: Array<Record<string, unknown>>; pagination: { page: number; limit: number; total: number; totalPages: number } }>(
      `/jobs?${q.toString()}`,
    );
  },
  retry: (jobId: string) => apiFetch(`/jobs/${jobId}/retry`, { method: 'POST' }),
};

export const extractionApi = {
  getCurrent: (documentId: string) =>
    apiFetch<{ document: Record<string, unknown>; extraction: Record<string, unknown> | null }>(
      `/documents/${documentId}/extraction`,
    ),
  listVersions: (documentId: string) =>
    apiFetch<{ items: Array<Record<string, unknown>> }>(`/documents/${documentId}/extractions`),
  updateFields: (extractionId: string, payload: InvoicePayload, editReason?: string) =>
    apiFetch(`/extractions/${extractionId}`, {
      method: 'PATCH',
      body: JSON.stringify({ payload, editReason }),
    }),
  exportJson: (documentId: string) => apiFetch<Record<string, unknown>>(`/documents/${documentId}/export`),
  exportCsvBlob: (documentId: string) => apiFetchBlob(`/documents/${documentId}/export.csv`),
};

export const reviewsApi = {
  queue: () => apiFetch<{ items: Array<Record<string, unknown>> }>('/reviews/queue'),
  submit: (extractionId: string, data: SubmitReviewInput) =>
    apiFetch(`/extractions/${extractionId}/reviews`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  history: (documentId: string) =>
    apiFetch<{ items: Array<Record<string, unknown>> }>(`/documents/${documentId}/reviews`),
};

export const analyticsApi = {
  overview: () => apiFetch<{
    summary: {
      totalDocuments: number;
      processedDocuments: number;
      pendingDocuments: number;
      awaitingReview: number;
      approvedDocuments: number;
      rejectedDocuments: number;
      failedDocuments: number;
      failedJobs: number;
      averageProcessingMs: number | null;
    };
    statusDistribution: Array<{ status: string; count: number }>;
    documentsByType: Array<{ documentType: string; count: number }>;
    documentsOverTime: Array<{ date: string; count: number }>;
    recentDocuments: Array<{ id: string; title: string; documentType: string; status: string; createdAt: string }>;
    recentActivity: Array<{ id: string; action: string; resourceType: string; createdAt: string; actor: { fullName: string } | null }>;
  }>('/analytics/overview'),
};

export const searchApi = {
  semantic: (query: string, limit = 8) =>
    apiFetch<{
      searchMode: 'semantic' | 'keyword_fallback';
      results: Array<{
        chunkId: string;
        documentId: string;
        documentTitle: string;
        documentStatus: string;
        pageNumber: number;
        excerpt: string;
        score: number;
      }>;
    }>('/search/semantic', { method: 'POST', body: JSON.stringify({ query, limit }) }),
  ask: (question: string) =>
    apiFetch<{
      answer: string;
      citations: Array<{ documentId: string; documentTitle: string; pageNumber: number | null; excerpt: string }>;
      provider: string;
      modelName: string;
    }>('/search/ask', { method: 'POST', body: JSON.stringify({ question }) }),
};

export const developerApi = {
  listKeys: () => apiFetch<{ items: Array<Record<string, unknown>> }>('/api-keys'),
  createKey: (data: CreateApiKeyInput) =>
    apiFetch<{ apiKey: Record<string, unknown>; plaintextKey: string }>('/api-keys', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  revokeKey: (id: string) => apiFetch(`/api-keys/${id}`, { method: 'DELETE' }),
  listKeyLogs: () => apiFetch<{ items: Array<Record<string, unknown>> }>('/api-keys/logs'),
  listWebhooks: () => apiFetch<{ items: Array<Record<string, unknown>> }>('/webhooks'),
  createWebhook: (data: CreateWebhookInput) =>
    apiFetch<{ endpoint: Record<string, unknown>; signingSecret: string }>('/webhooks', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  toggleWebhook: (id: string, isActive: boolean) =>
    apiFetch(`/webhooks/${id}`, { method: 'PATCH', body: JSON.stringify({ isActive }) }),
  deleteWebhook: (id: string) => apiFetch(`/webhooks/${id}`, { method: 'DELETE' }),
  listWebhookDeliveries: (id: string) =>
    apiFetch<{ items: Array<Record<string, unknown>> }>(`/webhooks/${id}/deliveries`),
  listAuditLogs: () => apiFetch<{ items: Array<Record<string, unknown>> }>('/audit-logs'),
};
