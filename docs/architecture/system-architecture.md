# System Architecture — DocuMind AI

> **Document Status:** Phase 0 — Proposed Architecture (No application code implemented yet)

---

## 1. Architectural Style

DocuMind AI uses a **Three-Tier Service Architecture** optimized for clarity, maintainability, and solo/small-team operational reliability:

1. **`apps/web` (React + TypeScript SPA):** Serves both the public marketing website and the authenticated multi-tenant SaaS dashboard with separate layouts and route guards.
2. **`apps/api` (Node.js + Express + TypeScript Modular Monolith + BullMQ Worker):** Owns authentication, RBAC, organization isolation, PostgreSQL/Prisma persistence, private MinIO file operations, deterministic business rule validation, job orchestration, Socket.IO real-time updates, webhooks, and public Developer APIs.
3. **`services/ai-service` (Python + FastAPI):** Dedicated AI & OCR compute service encapsulating multimodal Gemini calls, local Tesseract OCR fallback, document classification, schema-constrained Pydantic extraction, evidence mapping, and AI evaluation.

Why this split instead of pure Node.js or 10 microservices?
- **Node/TypeScript** excels at web APIs, auth, Prisma ORM, BullMQ job orchestration, and sharing Zod/TypeScript contracts with `apps/web`.
- **Python/FastAPI** is the strongest ecosystem for PDF/image preprocessing, Tesseract OCR (`pytesseract`/`pdf2image`), Pydantic structured AI schemas, and evaluation scripts.
- Keeping all core SaaS domains in **one modular monolith** (`apps/api`) avoids distributed transactions, service-discovery overhead, and premature microservice complexity.

---

## 2. Target Monorepo Structure

```text
documind-ai/
├── apps/
│   ├── web/                        # React + Vite + Tailwind + TanStack Query frontend
│   │   └── src/
│   │       ├── app/                # Router, providers, layouts (PublicLayout, AppLayout)
│   │       ├── components/         # Reusable UI primitives (Button, Card, Table, Modal, etc.)
│   │       ├── features/           # Feature slices (auth, dashboard, documents, processing,
│   │       │                       #   extraction, reviews, analytics, workflows, developer,
│   │       │                       #   team, settings)
│   │       ├── hooks/              # Shared React hooks (useSocket, useDebounce, etc.)
│   │       ├── lib/                # API client, queryClient, Zod helpers, design tokens
│   │       ├── services/           # Typed REST endpoint wrappers
│   │       ├── types/              # Frontend-specific TypeScript types
│   │       └── main.tsx
│   │
│   └── api/                        # Express + Prisma + BullMQ modular monolith
│       └── src/
│           ├── config/             # Env validation (Zod), logger, cors, storage, redis
│           ├── modules/            # Domain modules (routes, controller, service, repository, schema, types, tests)
│           │   ├── auth/
│           │   ├── users/
│           │   ├── organizations/
│           │   ├── memberships/
│           │   ├── documents/
│           │   ├── processing/
│           │   ├── extraction/
│           │   ├── reviews/
│           │   ├── analytics/
│           │   ├── api-keys/
│           │   ├── webhooks/
│           │   └── audit/
│           ├── common/             # Shared errors, pagination, crypto/hashing utilities
│           ├── database/           # Prisma client, migrations, seed scripts
│           ├── jobs/               # BullMQ queues, workers, retry/dead-letter handlers
│           ├── middleware/         # Auth JWT/API key, RBAC, org-context, rate-limit, error handler
│           ├── app.ts              # Express app wiring
│           └── server.ts           # HTTP + Socket.IO server & graceful shutdown
│
├── services/
│   └── ai-service/                 # Python 3.12 + FastAPI AI & OCR service
│       ├── app/
│       │   ├── api/                # FastAPI routers (/health, /v1/process-invoice, /v1/embed)
│       │   ├── core/               # Settings, logging, error handlers, internal auth middleware
│       │   ├── providers/          # Modular LLM provider interface + Gemini implementation
│       │   ├── pipelines/          # Orchestration pipeline (classify -> OCR/multimodal -> extract)
│       │   ├── classification/     # Document type classifier
│       │   ├── extraction/         # Invoice extraction prompts & schema mapping
│       │   ├── ocr/                # Tesseract + PDF rasterization fallback
│       │   ├── validation/         # AI-service structural checks before returning JSON
│       │   ├── schemas/            # Pydantic v2 input/output/evidence models
│       │   ├── evaluation/         # Synthetic dataset & accuracy benchmark runner
│       │   └── main.py
│       ├── tests/
│       ├── pyproject.toml
│       └── Dockerfile
│
├── packages/
│   ├── contracts/                  # Shared TS types & Zod DTOs between web and api
│   ├── config/                     # Shared ESLint / TSConfig base configs
│   └── validation/                 # Shared deterministic invoice & format validators
│
├── infra/
│   ├── docker/                     # Dockerfiles / init scripts (e.g., pgvector init)
│   ├── nginx/                      # Reverse proxy & TLS config (Phase 8)
│   ├── monitoring/                 # Health/log collection config (Phase 8)
│   └── scripts/                    # Backup, restore, deploy helper scripts
│
├── docs/                           # Synchronized engineering & learning documentation
├── tests/e2e/                      # Playwright end-to-end tests
├── .github/workflows/              # CI pipelines
├── docker-compose.yml
├── pnpm-workspace.yaml
├── package.json
├── .gitignore
├── .env.example
├── AGENTS.md
└── README.md
```

---

## 3. Infrastructure Components

| Component | Role | Public Exposure (Prod) |
| :--- | :--- | :--- |
| **Nginx** | TLS termination, reverse proxy to `web` & `api`, request size limits | Public (`80`, `443`) |
| **PostgreSQL (+ pgvector)** | Relational source of truth (users, orgs, docs metadata, jobs, extractions, reviews, audit logs, embeddings) | Private network only |
| **Redis** | BullMQ job queue backend, rate-limit store, Socket.IO adapter (if scaled) | Private network only |
| **MinIO** | S3-compatible private object storage for uploaded PDFs/images | Private network only (served via API proxy or short-lived signed URLs) |
| **BullMQ Worker** | Dedicated background process (can share codebase with `apps/api`) running async AI/webhook jobs | Private network only |
| **Python AI Service** | Internal HTTP service called exclusively by `apps/api` worker using an internal shared secret | Private network only |

---

## 4. End-to-End Request & Processing Flow

1. **Upload:** Browser sends `multipart/form-data` to `POST /api/v1/documents`. `apps/api` authenticates user, checks org membership & role, validates file magic bytes/MIME/size, hashes SHA-256, uploads bytes to private MinIO (`org/<orgId>/docs/<docId>/<versionId>`), and inserts `Document`, `DocumentVersion`, and `ProcessingJob` (`Queued`) in a database transaction.
2. **Queueing:** `apps/api` pushes a job to BullMQ (`document-processing` queue) with `jobId` for idempotency and immediately returns `202 Accepted`.
3. **AI Processing:** BullMQ worker transitions job to `Processing`, emits a Socket.IO event to room `org:<orgId>`, fetches a short-lived presigned read URL (or streams bytes) to `services/ai-service`, which classifies the document, runs Gemini multimodal extraction (with Tesseract OCR when needed/as fallback), attaches evidence metadata, and returns schema-validated JSON.
4. **Deterministic Validation:** Worker runs backend business rules (`subtotal + tax == total`, line items sum, date/currency/GSTIN checks, duplicate invoice number check).
   - If validation passes with no uncertain/missing critical fields → status `Completed` (still marked **AI-extracted / Pending optional review**, never falsely marked `Human Approved`).
   - If validation flags errors or missing/uncertain required fields → status `Review Required`.
5. **Human Review & Integration:** Reviewer opens Extraction UI, inspects original file alongside extracted fields, corrects values (creating a new `Extraction` version), and clicks Approve/Reject (`Review` + `AuditLog`). Approved outputs trigger outbound webhooks (`WebhookDelivery`).

---

## 5. Failure & Resilience Strategy

- **AI Provider Down / Quota Exceeded:** Python service returns structured `503`/`429` error with `retryable: true/false`. BullMQ applies exponential backoff up to max attempts, then moves to `Failed` with sanitized reason and UI **Retry** button.
- **Worker Crash Mid-Job:** BullMQ lock expires and re-queues stalled jobs; job handlers check DB state/idempotency keys to avoid duplicate `Extraction` rows.
- **Malformed AI Output:** Pydantic validation in Python + Zod validation in Node reject invalid payloads before DB persistence.
