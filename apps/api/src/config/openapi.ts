export function buildOpenApiDocument(baseUrl = '/api/v1') {
  return {
    openapi: '3.0.3',
    info: {
      title: 'DocuMind AI API',
      version: '1.0.0',
      description:
        'Enterprise AI Document Intelligence SaaS REST API supporting multi-tenant invoice ingestion, asynchronous extraction, deterministic validation, human review, semantic search, and webhooks.',
    },
    servers: [{ url: baseUrl }],
    components: {
      securitySchemes: {
        BearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        ApiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
      },
    },
    paths: {
      '/health': { get: { summary: 'System & dependency health check', tags: ['Health'] } },
      '/auth/register': { post: { summary: 'Register user account', tags: ['Auth'] } },
      '/auth/login': { post: { summary: 'Authenticate and obtain tokens', tags: ['Auth'] } },
      '/auth/refresh': { post: { summary: 'Rotate refresh cookie and issue access token', tags: ['Auth'] } },
      '/auth/logout': { post: { summary: 'Revoke active session', tags: ['Auth'] } },
      '/organizations': {
        get: { summary: 'List user organizations', tags: ['Organizations'] },
        post: { summary: 'Create organization', tags: ['Organizations'] },
      },
      '/organizations/{orgId}/switch': {
        post: { summary: 'Switch active organization', tags: ['Organizations'] },
      },
      '/documents': {
        post: { summary: 'Upload PDF/PNG/JPG documents', tags: ['Documents'] },
        get: { summary: 'List organization documents', tags: ['Documents'] },
      },
      '/documents/{id}': {
        get: { summary: 'Get document metadata and extraction summary', tags: ['Documents'] },
        delete: { summary: 'Delete document', tags: ['Documents'] },
      },
      '/documents/{id}/preview': { get: { summary: 'Stream inline document preview', tags: ['Documents'] } },
      '/documents/{id}/download': { get: { summary: 'Download original document', tags: ['Documents'] } },
      '/documents/{id}/process': { post: { summary: 'Start async AI processing job', tags: ['Processing'] } },
      '/documents/{id}/extraction': { get: { summary: 'Get current structured extraction', tags: ['Extraction'] } },
      '/documents/{id}/export': { get: { summary: 'Export structured invoice JSON', tags: ['Extraction'] } },
      '/jobs': { get: { summary: 'List processing jobs', tags: ['Processing'] } },
      '/jobs/{jobId}/retry': { post: { summary: 'Retry eligible failed job', tags: ['Processing'] } },
      '/reviews/queue': { get: { summary: 'List documents awaiting review', tags: ['Reviews'] } },
      '/extractions/{extractionId}/reviews': { post: { summary: 'Submit review decision', tags: ['Reviews'] } },
      '/analytics/overview': { get: { summary: 'Get DB-derived analytics metrics', tags: ['Analytics'] } },
      '/search/semantic': { post: { summary: 'Tenant-scoped semantic/keyword search', tags: ['Search'] } },
      '/search/ask': { post: { summary: 'Multi-document grounded Q&A', tags: ['Search'] } },
      '/api-keys': {
        get: { summary: 'List API keys', tags: ['Developer'] },
        post: { summary: 'Create API key (plaintext shown once)', tags: ['Developer'] },
      },
      '/api-keys/{id}': {
        delete: { summary: 'Revoke an API key', tags: ['Developer'] },
      },
      '/api-keys/logs': {
        get: { summary: 'List API usage logs recorded via X-API-Key', tags: ['Developer'] },
      },
      '/webhooks': {
        get: { summary: 'List webhook endpoints', tags: ['Webhooks'] },
        post: { summary: 'Create HMAC-signed webhook endpoint', tags: ['Webhooks'] },
      },
    },
  };
}
