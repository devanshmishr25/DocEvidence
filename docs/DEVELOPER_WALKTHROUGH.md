# DocuMind AI — Complete Developer Walkthrough

> **Purpose:** This guide walks you through the actual implemented **DocuMind AI** codebase—how the repository is organized, how every service communicates, how one invoice travels end-to-end from upload to JSON export, how security and AI guardrails work in code, and how to defend your engineering decisions in technical interviews.
>
> **Verification Transparency:** All TypeScript builds, unit tests, mocked Supertest API integration tests, frontend component tests, Python Ruff linting, and Pytest tests have been executed and verified. Live execution against **Docker Compose, PostgreSQL, Redis, MinIO, Tesseract OCR binary, Google Gemini API, and Playwright E2E** has **not** yet been run in this environment and is explicitly marked as *unverified at runtime* where applicable.

---

## Part 1: Repository Structure

DocuMind AI is organized as a **pnpm monorepo** (`pnpm-workspace.yaml` includes `apps/*` and `packages/*`) paired with a standalone **Python service** under `services/ai-service`.

### Top-Level Folders & Files

| Path | Responsibility |
| :--- | :--- |
| [apps/](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps) | Deployable user-facing and backend Node/TypeScript applications (`web` and `api`). |
| [packages/](file:///c:/Users/hp/OneDrive/Desktop/Docmind/packages) | Shared internal TypeScript libraries (`config`, `contracts`, `validation`) consumed by both `apps/web` and `apps/api`. |
| [services/](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services) | Non-Node services; currently houses [ai-service/](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service) (Python 3.12 + FastAPI). |
| [infra/](file:///c:/Users/hp/OneDrive/Desktop/Docmind/infra) | Production Dockerfiles ([api.Dockerfile](file:///c:/Users/hp/OneDrive/Desktop/Docmind/infra/docker/api.Dockerfile), [web.Dockerfile](file:///c:/Users/hp/OneDrive/Desktop/Docmind/infra/docker/web.Dockerfile)), Postgres extension init SQL ([postgres-init.sql](file:///c:/Users/hp/OneDrive/Desktop/Docmind/infra/docker/postgres-init.sql)), Nginx configs ([nginx.conf](file:///c:/Users/hp/OneDrive/Desktop/Docmind/infra/nginx/nginx.conf), [web-spa.conf](file:///c:/Users/hp/OneDrive/Desktop/Docmind/infra/nginx/web-spa.conf)), and backup/restore scripts ([backup.sh](file:///c:/Users/hp/OneDrive/Desktop/Docmind/infra/scripts/backup.sh), [restore.sh](file:///c:/Users/hp/OneDrive/Desktop/Docmind/infra/scripts/restore.sh)). |
| [docs/](file:///c:/Users/hp/OneDrive/Desktop/Docmind/docs) | Engineering documentation: PRD, SRS, architecture diagrams, DB design, API spec, security design, ADRs, deployment guides, troubleshooting runbooks, learning roadmap, and this walkthrough. |
| [tests/](file:///c:/Users/hp/OneDrive/Desktop/Docmind/tests) | Cross-application Playwright end-to-end test suite ([invoice-journey.spec.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/tests/e2e/invoice-journey.spec.ts)). |
| [.github/](file:///c:/Users/hp/OneDrive/Desktop/Docmind/.github) | GitHub Actions CI workflow ([ci.yml](file:///c:/Users/hp/OneDrive/Desktop/Docmind/.github/workflows/ci.yml)). |
| [docker-compose.yml](file:///c:/Users/hp/OneDrive/Desktop/Docmind/docker-compose.yml) | Orchestrates `postgres`, `redis`, `minio`, `minio-init`, `ai-service`, `api`, `worker`, `web`, and `nginx` on a private `internal` Docker network. |
| [pnpm-workspace.yaml](file:///c:/Users/hp/OneDrive/Desktop/Docmind/pnpm-workspace.yaml) | Declares workspace globs `apps/*` and `packages/*`. |
| [package.json](file:///c:/Users/hp/OneDrive/Desktop/Docmind/package.json) | Root monorepo scripts (`build`, `typecheck`, `test`, `test:e2e`, `db:generate`, `db:migrate`, `db:seed`) and `pnpm.onlyBuiltDependencies`. |
| [tsconfig.base.json](file:///c:/Users/hp/OneDrive/Desktop/Docmind/tsconfig.base.json) | Shared strict TypeScript compiler flags (`strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`). |
| [.env.example](file:///c:/Users/hp/OneDrive/Desktop/Docmind/.env.example) | Template of all backend, database, storage, auth, AI, and frontend environment variables. |

### Applications & Packages Explained

1. **`apps/web` (`@documind/web`)** — React 19 + TypeScript + Vite + Tailwind CSS v4 + TanStack Query + React Hook Form + Zod SPA.
   - Entry points: [index.html](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/web/index.html) → [main.tsx](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/web/src/main.tsx) → [App.tsx](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/web/src/app/App.tsx).
   - Separates [PublicLayout.tsx](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/web/src/app/PublicLayout.tsx) (marketing + auth routes) from [AppLayout.tsx](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/web/src/app/AppLayout.tsx) (protected multi-tenant SaaS workspace).
2. **`apps/api` (`@documind/api`)** — Node.js + Express 5 + TypeScript + Prisma + BullMQ + Socket.IO modular monolith.
   - Entry points:
     - HTTP & Socket.IO server: [server.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/server.ts) (calls `createApp()` in [app.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/app.ts)).
     - Background queue worker: [worker.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/worker.ts) (`startWorkers()`).
   - Domain modules live under `apps/api/src/modules/` (`auth`, `organizations`, `memberships`, `documents`, `processing`, `extraction`, `reviews`, `analytics`, `search`, `api-keys`, `webhooks`, `audit`).
3. **`services/ai-service`** — Python 3.12 + FastAPI + Pydantic v2 + `google-genai` + PyMuPDF + Tesseract OCR service.
   - Entry point: [main.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/main.py) mounting `router` from [routes.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/api/routes.py).
4. **`packages/config` (`@documind/config`)** — Shared `tsconfig.node.json` and `tsconfig.react.json` presets extending `tsconfig.base.json`.
5. **`packages/contracts` (`@documind/contracts`)** — Shared Zod request/payload schemas and TypeScript interfaces ([index.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/packages/contracts/src/index.ts)).
6. **`packages/validation` (`@documind/validation`)** — Shared deterministic invoice validation engine ([invoice-validator.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/packages/validation/src/invoice-validator.ts)).

### How Monorepo & `pnpm` Workspaces Connect Everything
- `apps/api` and `apps/web` depend on `"@documind/contracts": "workspace:*"` and `"@documind/validation": "workspace:*"`.
- **Node (`apps/api`)** imports compiled CommonJS outputs (`./dist/index.js` via `"main"` in `package.json`), which is why `pnpm --filter @documind/contracts build` and `pnpm --filter @documind/validation build` run before building/running `apps/api`.
- **Vite (`apps/web`)** resolves `@documind/contracts` and `@documind/validation` directly to their TypeScript ESM source entry files (`src/index.ts`) via aliases in [vite.config.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/web/vite.config.ts) and `"module"` fields, avoiding CommonJS-to-ESM Rollup bundling mismatches.

---

## Part 2: Architecture

DocuMind AI follows a **Three-Tier Modular Monolith + Dedicated AI Compute Service** architecture:

```mermaid
flowchart TB
    Browser["Browser (React + TanStack Query + Socket.IO Client)"]
    Nginx["Nginx Reverse Proxy (:80) — / -> web, /api & /socket.io -> api"]

    subgraph NodeTier["apps/api (Node.js + Express + Prisma)"]
        ApiServer["HTTP API Server (server.ts / app.ts)"]
        SocketServer["Socket.IO Server (org:{orgId} rooms)"]
        Worker["BullMQ Worker Process (worker.ts)"]
        Validator["@documind/validation (Deterministic Rules)"]
    end

    subgraph PythonTier["services/ai-service (Python + FastAPI)"]
        FastAPI["FastAPI Internal API (:8000)"]
        OCR["PyMuPDF + Tesseract OCR"]
        Gemini["GeminiProvider (google-genai SDK)"]
    end

    subgraph Infra["Private Internal Infrastructure"]
        Postgres[("PostgreSQL 16 + pgvector")]
        Redis[("Redis 7 (BullMQ + Pub/Sub + Rate Limits)")]
        MinIO[("MinIO S3 (Private Bucket)")]
    end

    Browser -->|HTTP + WebSocket| Nginx
    Nginx -->|Static SPA| Browser
    Nginx -->|/api/v1 & /socket.io| ApiServer
    ApiServer <--> SocketServer
    ApiServer --> Postgres
    ApiServer --> Redis
    ApiServer --> MinIO
    Redis -->|Job Queue| Worker
    Redis -->|Pub/Sub Bridge| SocketServer
    Worker --> MinIO
    Worker -->|X-Internal-Service-Token| FastAPI
    Worker --> Validator
    Worker --> Postgres
    FastAPI --> OCR
    FastAPI --> Gemini
```

### Component Responsibilities

- **React Frontend (`apps/web`):** Renders the public marketing site and authenticated dashboard. Uses TanStack Query for server-state caching, React Hook Form + Zod for client validation, `apiFetch` / `apiFetchBlob` ([api-client.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/web/src/lib/api-client.ts)) with automatic 401 refresh rotation, and `useOrgSocket()` ([useSocket.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/web/src/hooks/useSocket.ts)) to invalidate caches on live job updates.
- **Express Backend (`apps/api`):** Owns user authentication, RBAC, tenant isolation, magic-byte file checks, MinIO streaming, job queueing, deterministic invoice rules, human review decisions, API keys, webhooks, analytics, and audit logs.
- **Python FastAPI AI Service (`services/ai-service`):** Stateless internal compute service reachable only with `X-Internal-Service-Token`. Handles PDF text reading, Tesseract OCR fallback, prompt-injection scanning, schema-constrained Gemini calls, embeddings, and grounded RAG Q&A.
- **PostgreSQL & Prisma:** Relational source of truth (`apps/api/prisma/schema.prisma`) storing users, organizations, document metadata (never binary blobs), jobs, versioned extractions, field evidence, reviews, API keys, webhooks, audit logs, and `DocumentChunk` (`pgvector` column in [migration.sql](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/prisma/migrations/20261220000000_init/migration.sql)).
- **Redis & BullMQ:** Powers two persistent queues (`document-processing` and `webhook-delivery` in [queue.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/jobs/queue.ts)), Redis-backed rate limiting ([rate-limit.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/middleware/rate-limit.ts)), and the Redis Pub/Sub bridge (`documind:org-events`) so separate `worker.ts` processes push real-time Socket.IO events through `server.ts`.
- **MinIO Object Storage:** Private S3-compatible bucket (`documind-private`) accessed via `@aws-sdk/client-s3` in `MinioStorageProvider` ([storage.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/config/storage.ts)). Swappable via `setStorageProvider(...)` (used by tests with `InMemoryStorageProvider`).
- **Gemini Integration:** Encapsulated behind `AIProvider` in [base.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/providers/base.py) and implemented by `GeminiProvider` in [gemini_provider.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/providers/gemini_provider.py).
- **Socket.IO:** Verifies JWT + `Membership` during handshake ([server.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/server.ts)), joins `org:{organizationId}`, and receives `job:status` and `document:updated` events.
- **Nginx:** Defined in [nginx.conf](file:///c:/Users/hp/OneDrive/Desktop/Docmind/infra/nginx/nginx.conf) (proxy `/api/` and `/socket.io/` to `api:4000`, `/` to `web:80`, `client_max_body_size 25M`) and [web-spa.conf](file:///c:/Users/hp/OneDrive/Desktop/Docmind/infra/nginx/web-spa.conf) (SPA fallback `try_files $uri $uri/ /index.html`). *(Containerized Nginx routing has not been executed live yet.)*

---

## Part 3: Complete Invoice Processing Journey

Below is the exact code-level trace of one invoice from login to JSON export.

### Step 1: User Logs In
1. User submits credentials in `LoginPage` ([LoginPage.tsx](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/web/src/features/auth/LoginPage.tsx)), validated locally by `LoginSchema` (`@documind/contracts`).
2. `authApi.login(data)` calls `POST /api/v1/auth/login` with `skipAuth: true` and `credentials: 'include'`.
3. Backend validates `LoginSchema` via `validateBody` ([auth.routes.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/modules/auth/auth.routes.ts)) under `authRateLimiter` (25 req/60s).
4. `AuthController.login` calls `AuthService.login` ([auth.service.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/modules/auth/auth.service.ts)):
   - Fetches `User` + `Membership` rows via `AuthRepository.findUserByEmail`.
   - Verifies password with `verifyPassword()` (`bcryptjs`).
   - Signs a 15-minute `accessToken` JWT (`signAccessToken`) and creates a random opaque refresh token whose SHA-256 hash (`sha256Hex`) is saved in **`RefreshSession`**.
   - Logs `auth.login_success` in **`AuditLog`**.
5. `AuthController.login` sets the `HttpOnly` cookie `documind_refresh_token` (`path: '/api/v1/auth'`) and returns `{ accessToken, user, memberships, activeOrganizationId }`.
6. Frontend `setAuthSession(auth)` ([auth-context.tsx](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/web/src/lib/auth-context.tsx)) stores `accessToken` in React state/ref (memory) and persists `activeOrganizationId` in `localStorage`.

### Step 2: User Selects an Organization
1. In [AppLayout.tsx](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/web/src/app/AppLayout.tsx), changing the organization dropdown calls `switchOrganization(orgId)` in [auth-context.tsx](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/web/src/lib/auth-context.tsx).
2. Frontend sends `POST /api/v1/organizations/:orgId/switch`.
3. `OrganizationsController.switchOrg` → `OrganizationsService.switchOrganization` ([organizations.service.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/modules/organizations/organizations.service.ts)) queries **`Membership`** (`organizationId_userId` unique key) to confirm access and returns `{ activeOrganizationId, organizationName, organizationSlug, role }`.
4. Subsequent API requests automatically attach `X-Organization-Id: <orgId>` via `apiFetch`, and `useOrgSocket` reconnects to Socket.IO room `org:{orgId}`.

### Step 3: User Uploads a PDF
1. On `DocumentsPage` ([DocumentsPage.tsx](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/web/src/features/documents/DocumentsPage.tsx)), user selects a `.pdf` file and clicks Upload.
2. `documentsApi.upload(files)` sends `multipart/form-data` (`files` field) to `POST /api/v1/documents`.
3. Backend middleware chain in [documents.routes.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/modules/documents/documents.routes.ts):
   - `authenticateJwtOrApiKey` verifies the Bearer JWT (or `X-API-Key`).
   - `requireOrgContext` verifies **`Membership`** for `X-Organization-Id`.
   - `requireRole('OWNER', 'ADMIN', 'MEMBER')` blocks `REVIEWER` accounts from uploading.
   - `multer` (`memoryStorage()`, max `15 MB` per file, max `10` files) parses buffers; oversized uploads are caught by `errorHandlerMiddleware` (`MulterError` → `413 FILE_TOO_LARGE`).

### Step 4: Backend Validates and Stores the File
1. `DocumentsController.upload` calls `DocumentsService.uploadDocuments` ([documents.service.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/modules/documents/documents.service.ts)).
2. `validateFileMagicAndMime` ([file-magic.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/common/file-magic.ts)) inspects the first bytes (`%PDF-` for PDF, `\x89PNG\r\n\x1a\n` for PNG, `\xFF\xD8\xFF` for JPEG), declared MIME type, and file extension, and sanitizes the display filename (`sanitizeDisplayFilename`). Invalid files throw `BadRequestError(..., 'INVALID_FILE_TYPE')`.
3. `sha256Hex(file.buffer)` computes the content checksum and checks `DocumentsRepository.findByChecksumInOrg` against **`DocumentVersion`** to flag duplicate uploads in the same org (non-blocking warning).
4. `DocumentsService` generates UUIDs for `documentId` and `versionId`, constructs storage key `orgs/${organizationId}/docs/${documentId}/${versionId}.pdf`, and calls `getStorageProvider().putObject(...)` (`MinioStorageProvider` uploads to private bucket `documind-private`).

### Step 5: Database Records Are Created
1. `DocumentsRepository.createDocumentWithVersion` ([documents.repository.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/modules/documents/documents.repository.ts)) runs a `prisma.$transaction`:
   - Inserts **`Document`** (`status: 'UPLOADED'`, `documentType: 'INVOICE'`, `currentVersionId: versionId`).
   - Inserts **`DocumentVersion`** (`versionNumber: 1`, `originalFilename`, `mimeType`, `fileSizeBytes`, `sha256Checksum`, `storageKey`).
2. `recordAuditLog` inserts `document.uploaded` into **`AuditLog`**.

### Step 6: BullMQ Schedules Processing
1. If organization setting `autoProcessOnUpload !== false` (or `x-auto-process` is not `'false'`), `DocumentsService` calls `ProcessingService.startProcessing` ([processing.service.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/modules/processing/processing.service.ts)).
2. Inside `prisma.$transaction`, it creates **`ProcessingJob`** (`status: 'QUEUED'`, `queueJobId: jobId`, `currentStage: 'Queued for AI extraction'`) and updates **`Document.status`** to `'PROCESSING'`.
3. `getQueueDispatcher().enqueueDocumentProcessing(...)` ([queue.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/jobs/queue.ts)) adds job `'process-document'` to BullMQ queue `'document-processing'` (`attempts: 3`, exponential backoff `3000ms`, `jobId: processingJobId`).
4. `emitOrgEvent(organizationId, 'job:status', ...)` broadcasts `QUEUED` status, and HTTP `POST /api/v1/documents` returns **`202 Accepted`** immediately.

### Step 7: Worker Sends the Document to the Python AI Service
1. BullMQ worker in [worker.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/worker.ts) consumes the job and calls `ProcessingService.executeProcessingJob(processingJobId)`.
2. **Idempotency check:** If `job.extraction` already exists, the worker logs and exits without re-running AI.
3. Worker updates **`ProcessingJob`** (`status: 'PROCESSING'`, `attemptCount` incremented, `startedAt` set) and emits `job:status` over Redis Pub/Sub → Socket.IO.
4. Worker downloads raw bytes from MinIO via `getStorageProvider().getObjectBuffer(job.documentVersion.storageKey)`.
5. `getAiServiceClient().processInvoice(...)` ([ai-client.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/modules/processing/ai-client.ts)) sends a `multipart/form-data` `POST` to `${AI_SERVICE_URL}/v1/process-invoice` with header `X-Internal-Service-Token` and an `AbortController` timeout (`AI_SERVICE_TIMEOUT_MS`, default `60000ms`).

### Step 8: OCR and Gemini Extraction Happen
1. FastAPI route `process_invoice` ([routes.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/api/routes.py)) verifies `verify_internal_token` via `hmac.compare_digest`, checks MIME type (`application/pdf`, `image/png`, `image/jpeg`) and size, and calls `process_invoice_pipeline` ([document_pipeline.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/pipelines/document_pipeline.py)).
2. `extract_document_text` ([tesseract_ocr.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/ocr/tesseract_ocr.py)) opens PDFs with `pymupdf`:
   - Pages with `>= 25` characters of embedded text use `method="pdf_text"`.
   - Pages with `< 25` characters (or PNG/JPEG images) are rasterized/converted and passed to local `tesseract` subprocess (`method="tesseract_ocr"`) if `is_tesseract_available()` is true.
3. `detect_prompt_injection_signals` ([security.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/core/security.py)) scans extracted text for adversarial patterns; `precheck_document_text` ([classifier.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/classification/classifier.py)) logs heuristic invoice keywords.
4. `run_invoice_extraction` ([invoice_extractor.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/extraction/invoice_extractor.py)) invokes `GeminiProvider.extract_invoice` ([gemini_provider.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/providers/gemini_provider.py)):
   - Sends raw file bytes (`types.Part.from_bytes`) + delimited OCR text (`neutralize_untrusted_text`) to `client.aio.models.generate_content` with `temperature=0.0`, `response_mime_type="application/json"`, and `response_schema=_GeminiExtractionEnvelope`.
   - Validates JSON via Pydantic `_GeminiExtractionEnvelope.model_validate`, then `normalize_and_enrich_evidence` ensures top-level fields have `FieldEvidence` entries without fabricating confidence numbers, and `sanitize_invoice_payload` trims whitespace / uppercases currency & GSTIN.

### Step 9: Structured Output Returns to Node.js
1. FastAPI serializes `ProcessInvoiceResponse` (`classification`, `provider`, `modelName`, `extractionMethod`, `ocrUsed`, `pageCount`, `promptInjectionSignals`, `payload`, `evidence`, `ocrPages`, `processingDurationMs`).
2. `AiServiceClient.processInvoice` in Node parses `body.payload` strictly through `InvoicePayloadSchema.parse(body.payload)` (`@documind/contracts`).

### Step 10: Deterministic Validation Executes
1. Worker updates **`ProcessingJob`** to `VALIDATION_PENDING`.
2. Worker queries **`Extraction`** (`isCurrent: true`, `organizationId`, `documentId: { not: job.documentId }`) for a duplicate `invoiceNumber`.
3. Worker calls `validateInvoicePayload(aiResponse.payload, { duplicateInvoiceMatch, fieldEvidence: aiResponse.evidence })` ([invoice-validator.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/packages/validation/src/invoice-validator.ts)), running 12 deterministic checks (classification, required fields, ISO calendar dates, currency allowlist, non-negative numbers, line item `qty * unitPrice ≈ amount`, `sum(lineItems) ≈ subtotal`, tax breakdown, `subtotal + tax ≈ total`, Indian 15-char GSTIN + state code `01–38`, duplicate invoice warning, and uncertain field flags).

### Step 11: Extraction Is Stored
1. Inside `prisma.$transaction`, the worker:
   - Updates **`DocumentVersion.pageCount`**.
   - Marks any prior **`Extraction`** rows for that document `isCurrent: false`.
   - Creates **`Extraction`** (`versionNumber`, `rawNormalizedPayload`, `validationSummary`, `ocrText`, `isCurrent: true`, `editedByHuman: false`).
   - Bulk-inserts **`ExtractedField`** rows for evidence items.
   - Sets **`Document.status`** and **`ProcessingJob.status`** to `'REVIEW_REQUIRED'` (if `classification !== 'invoice'` or `validationSummary.requiresReview === true`) or `'COMPLETED'` (never auto-`'APPROVED'`).
   - Recreates **`DocumentChunk`** rows (900-char chunks) and attempts best-effort embeddings via `/v1/embed`.
2. Emits Socket.IO `job:status` and calls `triggerOrgWebhooks` (`extraction.review_required` or `job.completed`).

### Step 12: User Reviews and Edits Extracted Data
1. Reviewer opens `ReviewQueuePage` ([ReviewQueuePage.tsx](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/web/src/features/reviews/ReviewQueuePage.tsx)) (`GET /api/v1/reviews/queue`) and clicks **Inspect & Review** → `/app/documents/:id` (`ExtractionDetailPage` in [ExtractionDetailPage.tsx](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/web/src/features/extraction/ExtractionDetailPage.tsx)).
2. Frontend loads:
   - `GET /api/v1/documents/:id/extraction` (`ExtractionController.getCurrent`)
   - `GET /api/v1/documents/:id/extractions` (`ExtractionController.listVersions`)
   - `GET /api/v1/documents/:id/preview` (`DocumentsController.preview` via `apiFetchBlob`, streaming raw bytes from MinIO with `X-Content-Type-Options: nosniff`).
3. If the user edits fields and clicks **Save Changes**, `PATCH /api/v1/extractions/:extractionId` (`ExtractionService.updateFields`) re-runs `validateInvoicePayload`, marks prior versions `isCurrent: false`, creates a **new** **`Extraction`** row (`editedByHuman: true`, `extractionMethod: 'human_edited'`), and writes `extraction.edited` to **`AuditLog`**.

### Step 13: User Approves or Rejects
1. User enters an optional comment (mandatory when rejecting) and clicks **Approve Extraction** or **Reject Extraction**.
2. `reviewsApi.submit` sends `POST /api/v1/extractions/:extractionId/reviews` (`requireRole('OWNER', 'ADMIN', 'REVIEWER')`).
3. `ReviewsService.submitReview` ([reviews.service.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/modules/reviews/reviews.service.ts)):
   - If `updatedPayload` is provided, saves a new human-edited `Extraction` version first.
   - Inserts **`Review`** (`decision`, `comment`, `fieldChanges`) and updates **`Document.status`** (`'APPROVED'` or `'REJECTED'`) inside `prisma.$transaction`.
   - Records **`AuditLog`** (`review.approved` / `review.rejected`), emits Socket.IO `document:updated`, and triggers **`WebhookEndpoint`** deliveries via `triggerOrgWebhooks`.

### Step 14: User Exports the Result
1. User clicks **Export JSON** or **Export CSV** in `ExtractionDetailPage`.
2. `extractionApi.exportJson(id)` calls `GET /api/v1/documents/:id/export` (`ExtractionController.exportJson` → `ExtractionService.exportJson`).
3. `extractionApi.exportCsvBlob(id)` calls `GET /api/v1/documents/:id/export.csv` (`ExtractionController.exportCsv` → `ExtractionService.exportCsv`, which also neutralizes leading `=`, `+`, `-`, `@` spreadsheet formula characters).
4. JSON returns downloadable structured output (`Content-Disposition: attachment; filename="invoice-<id>.json"`) containing `schemaVersion`, `exportedAt`, `document` (including `isHumanApproved` boolean derived strictly from `document.status === 'APPROVED'` + an `APPROVED` review record), `extraction` metadata, `validationSummary`, and `invoice` payload; CSV returns flat invoice + line-item rows (`text/csv`).

---

## Part 4: Database

All relational models are defined in [schema.prisma](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/prisma/schema.prisma) and initialized with [migration.sql](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/prisma/migrations/20261220000000_init/migration.sql) (PostgreSQL 16 with `pgcrypto` and `vector` extensions). *(Note: SQL migration execution against a live PostgreSQL server is unverified at runtime in this environment.)*

### Entity-Relationship Diagram

```mermaid
erDiagram
    Organization ||--o{ Membership : "has"
    User ||--o{ Membership : "joins"
    User ||--o{ RefreshSession : "holds"
    User ||--o{ PasswordResetToken : "requests"
    Organization ||--o{ Document : "owns"
    User ||--o{ Document : "uploads"
    Document ||--o{ DocumentVersion : "revisions"
    Document ||--o{ ProcessingJob : "runs"
    DocumentVersion ||--o{ ProcessingJob : "target"
    ProcessingJob ||--o| Extraction : "produces"
    Document ||--o{ Extraction : "versions"
    Extraction ||--o{ ExtractedField : "evidence"
    Extraction ||--o{ Review : "decisions"
    User ||--o{ Review : "reviews"
    Organization ||--o{ AuditLog : "audits"
    Organization ||--o{ ApiKey : "issues"
    ApiKey ||--o{ ApiUsageLog : "logs"
    Organization ||--o{ WebhookEndpoint : "subscribes"
    WebhookEndpoint ||--o{ WebhookDelivery : "attempts"
    Document ||--o{ DocumentChunk : "indexed_as"
```

### Prisma Models Explained

1. **`Organization`:** Tenant root (`id`, `name`, `slug` unique, `settings` JSONB holding `autoProcessOnUpload`, `requireReviewOnLowConfidence`, `notifyOnJobFailure`, `notifyOnReviewRequired`, `defaultCurrency`).
2. **`User`:** Global user identity (`id`, `email` unique, `passwordHash`, `fullName`, `isActive`).
3. **`Membership`:** Join table linking `Organization` and `User` with `role` (`OWNER | ADMIN | MEMBER | REVIEWER`). Enforces `@@unique([organizationId, userId])` and `@@index([userId])`.
4. **`RefreshSession` & `PasswordResetToken`:** Security token tables storing only `tokenHash` (`@unique`), `expiresAt`, and `revokedAt` / `usedAt` timestamps.
5. **`Document`:** Logical document record (`organizationId`, `uploadedById`, `title`, `documentType`, `status`, `currentVersionId`, `deletedAt` soft-delete timestamp). Composite indexes: `@@index([organizationId, status, createdAt(sort: Desc)])` and `@@index([organizationId, documentType])`.
6. **`DocumentVersion`:** File upload revision (`versionNumber`, `originalFilename`, `mimeType`, `fileSizeBytes`, `sha256Checksum`, `storageKey`, `pageCount`). Never stores raw binary bytes. Constraints: `@@unique([documentId, versionNumber])` and `@@index([organizationId, sha256Checksum])` for fast per-org duplicate detection.
7. **`ProcessingJob`:** Async worker lifecycle (`queueJobId` unique, `status` across 9 `JobStatus` states, `currentStage`, `attemptCount`, `errorCode`, `errorMessage`, `startedAt`, `completedAt`, `durationMs`). Indexed by `(organizationId, status, createdAt DESC)` and `(documentId)`.
8. **`Extraction`:** Immutable extraction snapshot (`processingJobId` `@unique` for 1-to-1 idempotency, `versionNumber`, `provider`, `modelName`, `extractionMethod`, `ocrUsed`, `ocrText`, `rawNormalizedPayload`, `validationSummary`, `isCurrent`, `editedByHuman`, `editReason`). Constraints: `@@unique([documentId, versionNumber])` and `@@index([organizationId, isCurrent])`.
9. **`ExtractedField`:** Queryable field-level provenance (`fieldPath`, `fieldValue`, `valueType`, `isUncertain`, `confidenceScore`, `confidenceNote`, `sourcePage`, `supportingText`, `boundingBox`). Indexed on `(extractionId, fieldPath)`.
10. **`Review`:** Append-only human review decision (`decision`: `APPROVED | REJECTED | CHANGES_REQUESTED`, `comment`, `fieldChanges` JSONB, `reviewerId`). Indexed on `(organizationId, createdAt DESC)` and `(extractionId)`.
11. **`AuditLog`:** Immutable compliance log (`organizationId` nullable for global login failures, `actorUserId`, `action`, `resourceType`, `resourceId`, `metadata`, `ipAddress`). Indexed on `(organizationId, createdAt DESC)`.
12. **`ApiKey` & `ApiUsageLog`:** Scoped programmatic access (`keyPrefix`, `keyHash` unique, `revokedAt`, `expiresAt`, `lastUsedAt`) and per-request telemetry (`method`, `path`, `statusCode`, `durationMs`).
13. **`WebhookEndpoint` & `WebhookDelivery`:** Outbound event subscriptions (`url`, `secretEncrypted`, `events` string array, `isActive`) and delivery attempt logs (`httpStatus`, `responseBody`, `attemptCount`, `status`, `nextRetryAt`).
14. **`DocumentChunk`:** Text chunks (`pageNumber`, `chunkIndex`, `content`, `embeddingJson`) plus a raw `embedding vector(768)` column and HNSW index (`DocumentChunk_embedding_hnsw_idx` using `vector_cosine_ops`) added directly in `migration.sql`. *(Note: `SearchService` in [search.service.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/modules/search/search.service.ts) currently reads `embeddingJson` in Node and computes cosine similarity or keyword fallback rather than issuing raw SQL `<=>` queries against the `vector(768)` column.)*

### How Organization Isolation Works in the Database Layer
Every tenant-owned table includes `organizationId`. Repository and service methods (e.g., `DocumentsRepository.findByIdInOrg`, `ExtractionService.getCurrentForDocument`, `ReviewsService.submitReview`, `ApiKeysService.revoke`, `WebhooksService.listDeliveries`) always include `organizationId` in Prisma `where` clauses.

---

## Part 5: Security

1. **JWT Access Tokens & Refresh Token Rotation:**
   - Access tokens are signed with `JWT_ACCESS_SECRET` (`15m` default) and kept in React memory (`tokenRef` in [auth-context.tsx](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/web/src/lib/auth-context.tsx))—never `localStorage`.
   - Refresh tokens are 40-byte random tokens (`generateOpaqueToken(40)`), stored in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in `production`) scoped to `path: '/api/v1/auth'`.
   - Only `sha256Hex(refreshToken)` is persisted in `RefreshSession`. Calling `POST /api/v1/auth/refresh` revokes the old session row (`revokedAt`) and issues a brand-new refresh token (rotation).
   - Password changes and password resets revoke all active `RefreshSession` rows for that user (`revokeAllUserSessions`).
2. **Passwords:** Hashed with `bcryptjs` at cost factor `12` (`hashPassword`, `verifyPassword` in [crypto.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/common/crypto.ts)).
3. **RBAC & Organization Isolation:**
   - `authenticateJwtOrApiKey` ([auth.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/middleware/auth.ts)) authenticates either Bearer JWT or `X-API-Key`.
   - `requireOrgContext` verifies an active `Membership` row for `(organizationId, userId)` (or locks an API key strictly to its owning `apiKeyOrganizationId`, rejecting mismatched `X-Organization-Id` headers with `403`).
   - `requireRole(...)` restricts sensitive endpoints (e.g., `REVIEWER` cannot upload or delete documents; only `OWNER`/`ADMIN` can manage API keys, webhooks, members, and delete documents; only `OWNER`/`ADMIN`/`REVIEWER` can edit extractions or submit reviews).
   - Socket.IO handshake in [server.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/server.ts) re-verifies JWT and `Membership` before joining `org:{orgId}`.
4. **File Upload Validation & Private Storage:**
   - `multer` enforces `MAX_FILE_SIZE_BYTES` (`15 MB`) and `MAX_FILES_PER_UPLOAD` (`10`), returning `413 FILE_TOO_LARGE` / `400 UPLOAD_ERROR` via [error-handler.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/middleware/error-handler.ts).
   - `validateFileMagicAndMime` ([file-magic.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/common/file-magic.ts)) verifies actual magic bytes (`%PDF-`, PNG signature, JPEG `FF D8 FF`) alongside MIME and file extension, and strips path traversal/control characters (`sanitizeDisplayFilename`).
   - MinIO `minio-init` in [docker-compose.yml](file:///c:/Users/hp/OneDrive/Desktop/Docmind/docker-compose.yml) sets `mc anonymous set none`, and `apps/api` never exposes `storageKey` in list/detail API responses—previews and downloads stream through authenticated endpoints with `X-Content-Type-Options: nosniff`.
5. **API Key Hashing:** `generateApiKey()` creates `dmk_live_<48-hex>`, exposes plaintext **once** at creation in `ApiKeysService.create`, and stores only `keyPrefix` + `sha256Hex(plaintext)`.
6. **Webhook Encryption, Signatures & SSRF Protection:**
   - `WebhooksService.create` generates `whsec_...` and encrypts it at rest with **AES-256-GCM** (`encryptSecret` using a 32-byte key derived from `WEBHOOK_ENCRYPTION_KEY`).
   - `assertSafeWebhookUrl` ([webhooks.service.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/modules/webhooks/webhooks.service.ts)) blocks non-HTTP(S) protocols, cloud metadata IPs (`169.254.169.254`, `metadata.google.internal`), internal Docker hostnames (`postgres`, `redis`, `minio`, `ai-service`, `api`, `worker`), and loopback/RFC-1918 private IPs + plain HTTP in `production`.
   - `executeWebhookDelivery` decrypts the secret and signs payloads with `X-DocuMind-Signature: t=<unix>,v1=<HMAC-SHA256>` (`signWebhookPayload`).
7. **Prompt-Injection Defenses & Internal Auth:**
   - `verify_internal_token` ([security.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/core/security.py)) protects `/v1/*` AI endpoints using constant-time `hmac.compare_digest` on `X-Internal-Service-Token`.
   - `detect_prompt_injection_signals` logs adversarial phrases (`ignore previous instructions`, `disregard system prompt`, `execute sql`, etc.) in `promptInjectionSignals`.
   - `neutralize_untrusted_text` escapes delimiter collisions and wraps OCR text inside `<<<UNTRUSTED_DOCUMENT>>> ... <<<END_UNTRUSTED_DOCUMENT>>>`.
   - `GeminiProvider` gives the model zero tools/function-calling access, sets `temperature=0.0`, and forces `response_schema=_GeminiExtractionEnvelope`.

---

## Part 6: AI Pipeline

1. **OCR & Text Extraction ([tesseract_ocr.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/ocr/tesseract_ocr.py)):**
   - `extract_document_text` reads PDFs page-by-page using PyMuPDF (`pymupdf.open`). Pages with `>= 25` chars use `pdf_text`. Sparse/scanned PDF pages are rasterized at 200 DPI and sent to the `tesseract` CLI (`--psm 6`) if `is_tesseract_available()` is true; PNG/JPEG files are normalized to RGB PNG via Pillow and passed to Tesseract when available.
   - Regardless of local OCR availability, `GeminiProvider.extract_invoice` receives the original document bytes via `types.Part.from_bytes` so Gemini can still process visual scans natively.
2. **Modular AI Provider Abstraction ([base.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/providers/base.py) & [gemini_provider.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/providers/gemini_provider.py)):**
   - `AIProvider` defines `extract_invoice`, `embed_texts`, and `answer_question`. Swapping or adding OpenAI/Anthropic/local VLM requires implementing one subclass.
   - `GeminiProvider` uses `google-genai` async client (`client.aio.models.generate_content`) with `tenacity` retries (3 attempts, exponential backoff) only on transient/rate-limit `AIProviderError(retryable=True)`.
3. **Extraction Schemas & Evidence Mapping:**
   - Pydantic v2 `InvoicePayload` ([invoice.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/schemas/invoice.py)) mirrors Zod `InvoicePayloadSchema` ([invoice.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/packages/contracts/src/invoice.ts)): `documentType`, `invoiceNumber`, `vendor`, `invoiceDate`, `dueDate`, `currency`, `subtotal`, `tax`, `taxDetails`, `total`, `lineItems`, `paymentDetails`, `notes`.
   - `normalize_and_enrich_evidence` ([invoice_extractor.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/extraction/invoice_extractor.py)) guarantees top-level fields have `FieldEvidence` entries, searches OCR text for `supportingText` snippets, marks missing fields `isUncertain=True` (`confidenceNote="missing_in_document"`), and **never fabricates numeric `confidenceScore` values** (leaves `confidenceScore=None` and `confidenceNote="unknown"` unless reported).
4. **Deterministic Validation & Human Review:**
   - `validateInvoicePayload` ([invoice-validator.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/packages/validation/src/invoice-validator.ts)) enforces math (`subtotal + tax == total` within `0.05` tolerance, line item `qty * unitPrice == amount`, sum of line items), calendar dates, currencies, GSTIN regex + state code, and duplicate invoice warnings.
   - Any error, warning, or non-invoice classification sets `requiresReview: true` and routes the document to `REVIEW_REQUIRED` for human editing and explicit `APPROVED`/`REJECTED` sign-off.
5. **Failure & Incomplete Information Handling:**
   - **Missing `GEMINI_API_KEY`:** `GeminiProvider._require_client()` raises `AIProviderError(..., code="AI_PROVIDER_NOT_CONFIGURED", status_code=503, retryable=False)`. The worker marks the job and document `FAILED` immediately without wasting BullMQ retries, and surfaces `errorCode` / `errorMessage` in `ProcessingJobsPage` with a **Retry** button once configured.
   - **429 Quota / 5xx Transient Errors:** Mapped to `retryable=True`; `tenacity` retries inside Python and BullMQ retries up to 3 times with exponential backoff before marking `FAILED` and firing `job.failed` webhooks.
   - **Malformed JSON from AI:** Caught by `json.JSONDecodeError` / `ValidationError` → `502 AI_MALFORMED_RESPONSE` (and Node also validates with `InvoicePayloadSchema.parse`).
   - **Incomplete Invoice Fields:** Explicitly represented as `null`, flagged as `MISSING_*` errors/warnings by `validateInvoicePayload`, and routed to `REVIEW_REQUIRED` instead of guessing values.

---

## Part 7: Technical Interview Preparation (25 Q&A Based on Actual Code)

1. **Q: Why did you choose a modular monolith (`apps/api`) plus one Python service (`services/ai-service`) instead of all-Node or 8 microservices?**  
   **A:** `apps/api` keeps auth, RBAC, Prisma transactions, BullMQ queues, and webhooks inside a single ACID database boundary without distributed-transaction complexity, while `services/ai-service` isolates Python-native PDF (`pymupdf`), OCR (`tesseract`), `google-genai`, and evaluation tooling (`app/evaluation/evaluator.py`) behind an internal HTTP contract (`X-Internal-Service-Token`).

2. **Q: How do `apps/web` and `apps/api` share validation schemas without runtime drift?**  
   **A:** Both depend on `@documind/contracts` (`packages/contracts/src/*.ts`) and `@documind/validation` (`packages/validation/src/invoice-validator.ts`). `apps/api` imports compiled CommonJS `dist/index.js`, while Vite (`apps/web/vite.config.ts`) aliases directly to TypeScript ESM `src/index.ts` sources.

3. **Q: Why does `POST /api/v1/documents` return `202 Accepted` instead of waiting for Gemini?**  
   **A:** OCR and multimodal LLM inference take seconds and can hit transient `429`/`503` errors. `DocumentsService.uploadDocuments` stores the file in MinIO, writes `Document`/`DocumentVersion`/`ProcessingJob` rows, enqueues the job to BullMQ (`queue.ts`), and returns `202` immediately so HTTP connections do not time out.

4. **Q: How do you prevent duplicate processing if BullMQ redelivers a job?**  
   **A:** Two layers: BullMQ uses `jobId: processingJobId`, `ProcessingJob.queueJobId` and `Extraction.processingJobId` are `@unique` in Prisma (`schema.prisma`), and `ProcessingService.executeProcessingJob` checks `if (job.extraction) return;` before calling the AI service.

5. **Q: How do Socket.IO real-time updates reach the browser when jobs run in a separate `worker.ts` process?**  
   **A:** `emitOrgEvent` (`apps/api/src/jobs/socket-emitter.ts`) publishes `{ organizationId, event, payload }` to Redis channel `documind:org-events`. `server.ts` subscribes to that channel via `subRedis` and emits to `io.to('org:' + organizationId)`.

6. **Q: How is Socket.IO secured so Org A cannot spy on Org B's job progress?**  
   **A:** `io.use` in `apps/api/src/server.ts` verifies the JWT (`verifyAccessJwt(token)`) and queries `prisma.membership.findUnique` for `(organizationId, userId)` before allowing the socket to join `org:{organizationId}`.

7. **Q: Why are access tokens stored in memory (`useRef`/state) while refresh tokens use `HttpOnly` cookies?**  
   **A:** Storing access tokens in `localStorage` exposes them to XSS. Keeping the 15-minute access JWT in React memory (`auth-context.tsx`) and rotating a `HttpOnly`, `SameSite=Lax` cookie (`path: '/api/v1/auth'`) backed by SHA-256 hashes in `RefreshSession` reduces XSS token theft and enables instant session revocation.

8. **Q: What happens when a refresh token is used in `AuthService.refresh`?**  
   **A:** `AuthService.refresh` hashes the cookie (`sha256Hex`), verifies an unrevoked, unexpired `RefreshSession`, marks that session `revokedAt = new Date()`, and issues a new refresh session + access JWT (token rotation).

9. **Q: Why check magic bytes in `validateFileMagicAndMime` instead of trusting `file.mimetype`?**  
   **A:** `Content-Type` and `.pdf` extensions are client-controlled headers and easily spoofed. `validateFileMagicAndMime` (`apps/api/src/common/file-magic.ts`) checks actual file headers (`%PDF-`, `\x89PNG\r\n\x1a\n`, `\xFF\xD8\xFF`) alongside MIME and extension.

10. **Q: How does DocuMind prevent path traversal or public bucket exposure for uploaded files?**  
    **A:** Original filenames are sanitized only for display (`sanitizeDisplayFilename`), MinIO is initialized with `mc anonymous set none`, storage keys use server-generated UUIDs (`orgs/{orgId}/docs/{docId}/{verId}.ext`), `storageKey` is omitted from API responses, and `DocumentsController.preview`/`download` stream bytes only after `requireOrgContext`.

11. **Q: What happens if a user uploads a file larger than 15 MB?**  
    **A:** `multer` aborts with `MulterError` (`LIMIT_FILE_SIZE`), which `errorHandlerMiddleware` (`apps/api/src/middleware/error-handler.ts`) maps to `413 FILE_TOO_LARGE` instead of an unhandled `500`.

12. **Q: How do you enforce multi-tenant isolation across the backend?**  
    **A:** `requireOrgContext` (`apps/api/src/middleware/auth.ts`) validates `Membership` (or locks `X-API-Key` to `apiKeyOrganizationId`), and every Prisma query in `DocumentsRepository`, `ProcessingService`, `ExtractionService`, `ReviewsService`, `SearchService`, `ApiKeysService`, `WebhooksService`, and `AnalyticsService` explicitly filters by `organizationId`.

13. **Q: Why are `ApiKey` secrets hashed with SHA-256 (`sha256Hex`) while `WebhookEndpoint` secrets are encrypted with AES-256-GCM?**  
    **A:** API keys are inbound credentials verified on lookup (`WHERE keyHash = sha256(header)`), so one-way hashing is sufficient and safer. Outbound webhooks require the server to **sign** payloads with the shared secret (`HMAC-SHA256` in `signWebhookPayload`), so `WebhooksService` must recover the secret via `decryptSecret`.

14. **Q: How does `WebhooksService` mitigate SSRF attacks?**  
    **A:** `assertSafeWebhookUrl` (`apps/api/src/modules/webhooks/webhooks.service.ts`) rejects non-HTTP(S) protocols, blocks cloud metadata (`169.254.169.254`) and internal service hostnames (`postgres`, `redis`, `minio`, `ai-service`, `api`, `worker`), and requires public HTTPS URLs when `NODE_ENV === 'production'`.

15. **Q: How can a webhook receiver verify that an event came from DocuMind AI?**  
    **A:** `executeWebhookDelivery` sends `X-DocuMind-Signature: t=<unix>,v1=<hex>` (`signWebhookPayload` computes `HMAC-SHA256(secret, "${timestamp}.${bodyJson}")`), allowing receivers to verify both authenticity and timestamp freshness.

16. **Q: How do you defend against prompt injection hidden inside an uploaded invoice PDF?**  
    **A:** `security.py` scans text via `detect_prompt_injection_signals` and wraps OCR text in `<<<UNTRUSTED_DOCUMENT>>>` delimiters (`neutralize_untrusted_text`), `GeminiProvider` gives the LLM no tool/SQL execution access, `response_schema` constrains output to JSON, and `validateInvoicePayload` checks all arithmetic deterministically in Node.

17. **Q: Does DocuMind run Tesseract OCR on every single PDF?**  
    **A:** No. `extract_document_text` (`tesseract_ocr.py`) reads embedded PDF text via `pymupdf` first and triggers 200 DPI rasterization + `tesseract` OCR only on pages with `< 25` characters or on raster images (PNG/JPEG), when the `tesseract` binary is present.

18. **Q: What happens when `GEMINI_API_KEY` is missing or quota is exceeded?**  
    **A:** `GeminiProvider` never returns fake mock data. Missing key raises `503 AI_PROVIDER_NOT_CONFIGURED` (`retryable=False`); quota/5xx errors raise `429`/`503` (`retryable=True`) with `tenacity` + BullMQ backoff retries, eventually marking `ProcessingJob.status = 'FAILED'` with `errorCode`/`errorMessage` visible in the UI.

19. **Q: How does DocuMind represent uncertain or missing fields without fabricating confidence scores?**  
    **A:** Prompts instruct Gemini to return `null` for missing fields. `normalize_and_enrich_evidence` leaves `confidenceScore=None` unless model-reported, sets `confidenceNote` to `'missing_in_document'` or `'unknown'`, marks `isUncertain=True` for missing fields, and links `supportingText` from OCR when found.

20. **Q: Why is `validateInvoicePayload` implemented in TypeScript (`packages/validation`) and run in `apps/api`?**  
    **A:** Business rules (subtotal + tax = total, line-item math, valid calendar dates, GSTIN format, and DB-backed duplicate invoice checks) are deterministic backend invariants that must execute on both initial AI output (`ProcessingService`) and human edits (`ExtractionService.updateFields`)—and can even be shared with `apps/web`.

21. **Q: Why does editing an extracted field create a new `Extraction` row instead of updating the existing row in place?**  
    **A:** Keeping `Extraction` immutable (`isCurrent: false` on old versions, `versionNumber + 1` on new rows with `editedByHuman: true`) preserves full provenance between what AI extracted vs. what a human corrected for compliance and future evaluation.

22. **Q: Can an AI extraction ever be marked `APPROVED` automatically?**  
    **A:** No. `ProcessingService` only sets `COMPLETED` or `REVIEW_REQUIRED`. Only `ReviewsService.submitReview` (`POST /api/v1/extractions/:extractionId/reviews` by `OWNER`, `ADMIN`, or `REVIEWER`) sets `Document.status = 'APPROVED'`, and `ExtractionService.exportJson` checks both `document.status === 'APPROVED'` and an `APPROVED` review row before setting `isHumanApproved: true`.

23. **Q: How does RAG / semantic search work today, and what happens if embeddings aren't available?**  
    **A:** During processing, `ProcessingService` splits text into 900-char `DocumentChunk` rows and attempts best-effort `/v1/embed`. In `SearchService.semanticSearch`, if `embeddingJson` vectors exist and `/v1/embed` succeeds, it ranks tenant chunks by cosine similarity (`searchMode: 'semantic'`); otherwise it falls back cleanly to case-insensitive term matching (`searchMode: 'keyword_fallback'`). *(Note: querying the `pgvector` HNSW SQL index directly is not yet wired in `SearchService`.)*

24. **Q: How did you handle TypeScript & Vite resolution in a pnpm monorepo during verification?**  
    **A:** Two real fixes: (1) `apps/api/tsconfig.json` disables `"declaration"` and routes use `getRouteParam` (`apps/api/src/common/params.ts`) to satisfy Express 5's `string | string[]` param typing and avoid pnpm `TS2742` non-portable type errors; (2) `apps/web/vite.config.ts` aliases `@documind/contracts` and `@documind/validation` to their `.ts` sources so Rollup bundles ESM cleanly, and `error-handler.ts` checks duck-typed `err.name === 'ZodError'` in case workspace packages resolve separate `zod` instances.

25. **Q: What still needs to be verified before calling this system production-ready?**  
    **A:** Running `docker compose up` with live PostgreSQL (`prisma migrate deploy`), Redis (real BullMQ + Pub/Sub), MinIO (real S3 stream I/O), `tesseract-ocr` binary, live `GEMINI_API_KEY` evaluation (`app/evaluation/evaluator.py`), Playwright E2E (`tests/e2e/invoice-journey.spec.ts`), and TLS/Certbot configuration on the target Linux VPS.
