<p align="left">
  <img src="apps/web/public/images/brand-logo.png" alt="DocEvidence" width="190" />
</p>

# DocEvidence

[![CI](https://github.com/devanshmishr25/DocEvidence/actions/workflows/ci.yml/badge.svg)](https://github.com/devanshmishr25/DocEvidence/actions/workflows/ci.yml)
[![Live App](https://img.shields.io/badge/Live%20App-docevidence.vercel.app-2563EB?style=flat-square&logo=vercel&logoColor=white)](https://docevidence.vercel.app)
[![API Health](https://img.shields.io/badge/API-Render-46E3B7?style=flat-square&logo=render&logoColor=0F172A)](https://docevidence-api.onrender.com/api/v1/health)
[![AI Service](https://img.shields.io/badge/AI%20Service-FastAPI%20%2B%20Gemini-009688?style=flat-square&logo=fastapi&logoColor=white)](https://docevidence-ai.onrender.com/health)

Multi-tenant invoice intake, OCR/LLM extraction, deterministic rule verification, and human review platform.

Built as a TypeScript `pnpm` monorepo (`apps/web`, `apps/api`, `packages/*`) paired with a Python `FastAPI` service (`services/ai-service`) so vendor bills move from upload to audited CSV/JSON exports without trusting raw AI output blindly.

---

## Live Links

| Service | Endpoint | Host |
| :--- | :--- | :--- |
| **Web Application** | https://docevidence.vercel.app | Vercel |
| **REST API & Socket.IO** | https://docevidence-api.onrender.com/api/v1/health | Render (Node + Embedded BullMQ Worker) |
| **AI & OCR Microservice** | https://docevidence-ai.onrender.com/health | Render (Docker + FastAPI + Tesseract + Gemini) |
| **OpenAPI Schema** | https://docevidence-api.onrender.com/api/v1/openapi.json | Express API |

> Render Free Web Services and Neon PostgreSQL scale down when idle, so the first request after ~15 minutes of inactivity can take 30–50 seconds to cold-start.

---

## Tech Stack

**Frontend (`apps/web`)**

![React](https://img.shields.io/badge/React%2019-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![TanStack Query](https://img.shields.io/badge/TanStack%20Query-FF4154?style=flat-square&logo=reactquery&logoColor=white)
![React Hook Form](https://img.shields.io/badge/React%20Hook%20Form-EC5990?style=flat-square&logo=reacthookform&logoColor=white)
![Zod](https://img.shields.io/badge/Zod-3E67B1?style=flat-square&logo=zod&logoColor=white)
![Socket.IO Client](https://img.shields.io/badge/Socket.IO-010101?style=flat-square&logo=socketdotio&logoColor=white)

**Backend, Queues & Data (`apps/api`)**

![Node.js](https://img.shields.io/badge/Node.js%2022-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=flat-square&logo=express&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL%20%2B%20pgvector-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis%20%2B%20BullMQ-DC382D?style=flat-square&logo=redis&logoColor=white)
![MinIO](https://img.shields.io/badge/MinIO%20%2F%20S3-C72E49?style=flat-square&logo=minio&logoColor=white)
![Supabase Storage](https://img.shields.io/badge/Supabase%20Storage-3ECF8E?style=flat-square&logo=supabase&logoColor=white)

**AI & OCR Microservice (`services/ai-service`)**

![Python](https://img.shields.io/badge/Python%203.12-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![Pydantic](https://img.shields.io/badge/Pydantic%20v2-E92063?style=flat-square&logo=pydantic&logoColor=white)
![Google Gemini](https://img.shields.io/badge/Google%20Gemini-8E75B2?style=flat-square&logo=googlegemini&logoColor=white)
![PyMuPDF & Tesseract](https://img.shields.io/badge/PyMuPDF%20%2B%20Tesseract%20OCR-1E293B?style=flat-square)

**Tooling, Testing & Deployment**

![pnpm](https://img.shields.io/badge/pnpm%20Workspaces-F69220?style=flat-square&logo=pnpm&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=flat-square&logo=vitest&logoColor=white)
![Pytest](https://img.shields.io/badge/Pytest-0A9EDC?style=flat-square&logo=pytest&logoColor=white)
![Ruff](https://img.shields.io/badge/Ruff-D7FF64?style=flat-square&logo=ruff&logoColor=0F172A)
![Playwright](https://img.shields.io/badge/Playwright-2EAD33?style=flat-square&logo=playwright&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)
![Nginx](https://img.shields.io/badge/Nginx-009639?style=flat-square&logo=nginx&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub%20Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)
![Render](https://img.shields.io/badge/Render-46E3B7?style=flat-square&logo=render&logoColor=0F172A)

---

## System Architecture

```mermaid
flowchart LR
    Browser["React + Vite SPA (Vercel)"]
    API["Express API + Socket.IO (apps/api)"]
    Worker["BullMQ Worker"]
    PG[("PostgreSQL + pgvector")]
    Redis[("Redis / Upstash")]
    S3[("Private S3 / MinIO")]
    AI["FastAPI AI Service (services/ai-service)"]
    Gemini["Gemini API + Tesseract OCR"]
    Rules["@documind/validation"]

    Browser -->|"REST + WebSockets"| API
    API --> PG
    API --> S3
    API -->|"Enqueue job (202)"| Redis
    Redis --> Worker
    Worker -->|"Read file bytes"| S3
    Worker -->|"X-Internal-Service-Token"| AI
    AI --> Gemini
    Worker -->|"Verify math & GST rules"| Rules
    Worker -->|"Save extraction + chunks"| PG
    Worker -->|"Live job status"| Browser
```

---

## How an Invoice Flows Through the System

1. **Upload & Validation (`apps/api`):** Accepts PDF, PNG, and JPEG files via `POST /api/v1/documents`, checks file magic bytes (`%PDF-`, PNG, JPEG) to reject spoofed extensions, computes a SHA-256 checksum for duplicate flagging, and writes raw bytes to a private S3/MinIO bucket (PostgreSQL only stores metadata and keys).
2. **Async Queueing (`BullMQ` + `Redis`):** Creates `Document`, `DocumentVersion`, and `ProcessingJob` rows in PostgreSQL, pushes a job onto the `document-processing` queue, and returns `202 Accepted` immediately.
3. **OCR & Structured Extraction (`services/ai-service`):** Authenticated via `X-Internal-Service-Token`, FastAPI extracts embedded PDF text with `PyMuPDF` or falls back to `Tesseract OCR` for scanned pages/images, scans text for prompt-injection patterns, and calls `Google Gemini` (`temperature=0.0`) with a strict Pydantic response schema.
4. **Deterministic Rule Engine (`packages/validation`):** Checks line-item arithmetic (`quantity * unitPrice == amount`), `sum(lineItems) == subtotal`, tax breakdown, `subtotal + tax == total`, valid ISO dates, currency allowlist, Indian 15-char GSTIN formatting, and duplicate invoice numbers per organization.
5. **Side-by-Side Review & Export (`apps/web`):** Invoices with rule violations or uncertain fields route to the Review Queue (`REVIEW_REQUIRED`). Reviewers compare the document against editable fields, save versioned revisions, approve/reject with audit logs, and export formula-safe CSV or structured JSON.

---

## Engineering Decisions

- **Multi-Tenant Isolation & RBAC:** Every tenant query scopes explicitly by `organizationId`. Members carry `OWNER`, `ADMIN`, `REVIEWER`, or `MEMBER` roles, enforced on API routes and Socket.IO room subscriptions (`org:{organizationId}`).
- **Auth & Sessions:** Short-lived JWT access tokens in memory paired with rotating `HttpOnly` refresh cookies (`SameSite=None; Secure` automatically enabled for cross-origin HTTPS production). Programmatic clients use SHA-256 hashed `dmk_live_...` API keys (`X-API-Key`) with per-key expiry, usage logs, and an in-app live request tester.
- **Webhooks & Search:** Outgoing webhooks are delivered asynchronously via BullMQ with AES-256-GCM encrypted secrets, HMAC-SHA256 signatures, and private-IP SSRF guards. Document chunks (`900` chars) and `pgvector` embeddings power workspace search and citation-backed Q&A.

---

## Repository Layout

| Path | Contents |
| :--- | :--- |
| `apps/web` | Public pages (`/`, `/product`, `/solutions`, `/docs`, `/about`), split-screen auth, and workspace UI (`/app/*`) |
| `apps/api` | Express REST API, Socket.IO server, Prisma schema/migrations, BullMQ workers, and 12 domain modules |
| `services/ai-service` | FastAPI internal service (`app/`), OCR pipeline, Gemini provider, RAG Q&A, and Pytest suite |
| `packages/contracts` | Shared Zod schemas and TypeScript contracts (`@documind/contracts`) |
| `packages/validation` | Deterministic invoice math, date, currency, and GSTIN validator (`@documind/validation`) |
| `infra/` | Production Dockerfiles, Postgres `pgvector` init SQL, Nginx reverse-proxy configs, backup scripts |
| `docs/` | [Developer walkthrough](docs/DEVELOPER_WALKTHROUGH.md), ADRs (`docs/adr/`), API specification, DB design, runbooks |
| `tests/e2e` | Playwright end-to-end invoice journey tests |

---

## Local Setup

**Prerequisites:** Node.js `>=22`, `pnpm@10`, Python `>=3.11`, and Docker Desktop.

```powershell
# 1. Generate .env secrets, install workspace + Python deps, and run setup
.\scripts\setup.ps1        # Linux/macOS: bash scripts/setup.sh

# 2. Add your Gemini API key to .env
# GEMINI_API_KEY=your_key_here

# 3. Start PostgreSQL (pgvector), Redis, and MinIO
pnpm dev:infra

# 4. Run Python AI service, Express API, BullMQ worker, and Vite dev server
pnpm dev
```

Or boot the entire containerized stack behind Nginx:

```powershell
docker compose up --build -d
```

---

## Cloud Deployment (Free Tier Blueprint)

Ready-to-deploy configs are included for [vercel.json](vercel.json) and [render.yaml](render.yaml):

- **Frontend:** Import repo in Vercel (`vercel.json` builds shared packages + `apps/web/dist` with SPA rewrites). Set `VITE_API_BASE_URL` and `VITE_SOCKET_URL`.
- **Backend & AI:** Create a Render Blueprint from `render.yaml` (`docevidence-ai` Docker service + `docevidence-api` Node service with `RUN_EMBEDDED_WORKER=true` and `start:cloud`).
- **Managed Infra:** Connect **Neon** (`DATABASE_URL`), **Upstash Redis** (`rediss://` TLS `REDIS_URL`), and **Supabase Storage S3** (`S3_ENDPOINT`, `S3_REGION`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, private bucket `docevidence-private`).

---

## Scripts

| Command | Action |
| :--- | :--- |
| `pnpm doctor` | Checks `.env`, runtimes, Postgres, Redis, MinIO, AI service, and API health |
| `pnpm typecheck` | Runs `tsc --noEmit` across all TypeScript workspaces |
| `pnpm build` | Builds `@documind/contracts`, `@documind/validation`, `@documind/api`, and `@documind/web` |
| `pnpm test` | Runs Vitest suites across `packages/validation`, `apps/api`, and `apps/web` |
| `pnpm test:e2e` | Runs Playwright E2E suite against a running stack |
