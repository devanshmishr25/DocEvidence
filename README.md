# DocEvidence — Multi-Tenant AI Document Intelligence SaaS

[![CI](https://github.com/devanshmishr25/DocEvidence/actions/workflows/ci.yml/badge.svg)](https://github.com/devanshmishr25/DocEvidence/actions/workflows/ci.yml)

Enterprise-style, self-hostable and cloud-ready **AI Document & Invoice Intelligence Platform** built as a TypeScript pnpm monorepo (`apps/web`, `apps/api`, `packages/*`) paired with a Python FastAPI AI/OCR microservice (`services/ai-service`).

> Automated vendor bill intake, OCR + Google Gemini structured extraction, deterministic math/tax/GSTIN validation, side-by-side human review, `pgvector` semantic Q&A, HMAC webhooks, and `X-API-Key` developer access.

---

## Live Deployment

| Service | Live URL | Hosted On |
| :--- | :--- | :--- |
| **Web App (Frontend)** | **https://docevidence.vercel.app** | Vercel |
| **Backend API + Worker Health** | https://docevidence-api.onrender.com/api/v1/health | Render (Node + Embedded BullMQ Worker) |
| **AI & OCR Microservice** | https://docevidence-ai.onrender.com/health | Render (Docker + FastAPI + Tesseract + Gemini) |
| **OpenAPI Spec** | https://docevidence-api.onrender.com/api/v1/openapi.json | Express API |

> **Free-tier cold-start note:** Backend services on Render Free Tier and Neon PostgreSQL suspend after inactivity, so the very first request after an idle period can take ~30–50 seconds to wake up. Subsequent requests run immediately.

---

## Architecture Overview

```
Browser (React + Vite + TanStack Query + Socket.IO)
   │
   ├── HTTP / WebSockets ──▶ Express API + Socket.IO (apps/api)
   │                            ├── PostgreSQL + pgvector (Prisma ORM)
   │                            ├── Redis (BullMQ Queues, Rate Limits, Pub/Sub)
   │                            ├── MinIO / S3 Private Bucket (@aws-sdk/client-s3)
   │                            └── BullMQ Worker (standalone or RUN_EMBEDDED_WORKER=true)
   │                                    │
   │                                    ▼  (X-Internal-Service-Token)
   │                            FastAPI AI Service (services/ai-service)
   │                                    ├── PyMuPDF + Tesseract OCR fallback
   │                                    └── Schema-constrained Google Gemini + Embeddings
   │
   └── Shared Packages ──────▶ @documind/contracts (Zod) & @documind/validation (Math/GST Engine)
```

---

## Key Capabilities

- **Public Website & Split-Screen Auth:** Responsive marketing website (`/`, `/product`, `/solutions`, `/docs`, `/about`) + JWT & rotating `HttpOnly` refresh-cookie authentication (`/login`, `/register`).
- **Multi-Tenant Isolation & RBAC:** Strict `organizationId` scoping at the repository layer with `OWNER`, `ADMIN`, `REVIEWER`, and `MEMBER` roles plus full `AuditLog` tracking.
- **Secure Private Storage:** PDF/PNG/JPEG upload with magic-byte MIME verification, SHA-256 duplicate detection, and private S3/MinIO object streaming (no raw binaries stored in PostgreSQL).
- **Async AI & Deterministic Validation:** BullMQ worker (`apps/api`) sends documents to `services/ai-service` (PyMuPDF + Tesseract OCR + schema-constrained Gemini extraction + prompt-injection checks), then runs `@documind/validation` rules (line-item math, subtotal/tax/total checks, currency, dates, 15-char GSTIN format, duplicate invoice detection).
- **Side-by-Side Human Review & Exports:** Exception queue (`/app/reviews`) with original document preview, editable extraction fields, approval/rejection workflow, and formula-safe CSV + JSON exports.
- **Developer Platform & RAG Search:** `dmk_live_...` API key management with an interactive live API tester and usage logs, HMAC-SHA256 signed webhooks with SSRF guards, analytics, and `pgvector` multi-document Q&A.

---

## Repository Structure

| Path | Purpose |
| :--- | :--- |
| `apps/web` | React + TypeScript + Vite + Tailwind CSS + TanStack Query frontend |
| `apps/api` | Node.js + Express + Prisma + BullMQ + Socket.IO modular monolith |
| `services/ai-service` | Python FastAPI service for OCR, prompt-injection checks, Gemini extraction & RAG |
| `packages/contracts` | Shared Zod schemas & TypeScript interfaces (`@documind/contracts`) |
| `packages/validation` | Shared deterministic invoice rule engine (`@documind/validation`) |
| `infra/` | Dockerfiles, Nginx configs, Postgres init SQL, backup/restore scripts |
| `docs/` | Developer walkthrough, ADRs, API specs, database design, runbooks |
| `tests/e2e` | Playwright end-to-end invoice journey tests |

---

## Free Cloud Hosting Setup (No Credit Card Required)

The repo includes [vercel.json](vercel.json) and [render.yaml](render.yaml) to host the full stack on free tiers:

| Layer | Free Service | Key Settings |
| :--- | :--- | :--- |
| **Frontend** (`apps/web`) | **Vercel** | Import repo at root (`vercel.json` builds `apps/web/dist`); set `VITE_API_BASE_URL=https://<api>.onrender.com/api/v1` and `VITE_SOCKET_URL=https://<api>.onrender.com` |
| **API + Worker + AI** | **Render** (Blueprint via `render.yaml`) | Deploys `docevidence-ai` (Docker) + `docevidence-api` (`RUN_EMBEDDED_WORKER=true`, runs `prisma migrate deploy && node dist/server.js`) |
| **PostgreSQL + `pgvector`** | **Neon** | Copy pooled/direct Postgres `DATABASE_URL` into `docevidence-api` |
| **Redis** | **Upstash Redis** | Copy `rediss://...` TLS URL into `docevidence-api` `REDIS_URL` |
| **Private File Storage** | **Supabase Storage (S3)** | Create a private bucket (`docevidence-private`); set `S3_ENDPOINT`, `S3_REGION`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_BUCKET` |

> **Cross-Domain Cookie & Single-Container Worker Support:** When `FRONTEND_URL` uses `https://` in production, refresh cookies automatically use `SameSite=None; Secure`, and `RUN_EMBEDDED_WORKER=true` embeds the BullMQ document/webhook workers inside `docevidence-api` so Render's free Web Service handles both HTTP requests and background jobs.

---

## Local Development Setup

Prerequisites: **Node.js `>=22`**, **`pnpm@10`**, **Python `>=3.11`**, and **Docker Desktop** (for PostgreSQL, Redis, and MinIO).

1. **Run the automated setup script** (creates `.env` with random secrets, installs Node & Python dependencies, builds packages, and runs migrations if Docker is running):
   ```powershell
   .\scripts\setup.ps1
   ```
   *(Linux/macOS: `bash scripts/setup.sh`, or cross-platform: `pnpm setup`.)*
2. **Add your Google Gemini API key** in `.env`:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
3. **Start infrastructure and dev servers**:
   ```powershell
   pnpm dev:infra   # Starts PostgreSQL, Redis, and MinIO on 127.0.0.1
   pnpm dev         # Starts Python AI service, Express API, BullMQ worker, and Vite web app
   ```
   Open `http://localhost:5173`.
4. **Or run the full containerized stack**:
   ```powershell
   docker compose up --build -d
   ```
   Open `http://localhost`.

---

## Root Commands

| Command | Purpose |
| :--- | :--- |
| `pnpm setup` | Runs `scripts/setup.ps1` (Windows) or `scripts/setup.sh` (Linux/macOS) |
| `pnpm doctor` | Verifies `.env`, Node/pnpm, Python `.venv`, Prisma, Postgres, Redis, MinIO, AI, and API health |
| `pnpm typecheck` | Runs TypeScript `--noEmit` across all workspaces |
| `pnpm build` | Builds `@documind/contracts`, `@documind/validation`, `@documind/api`, and `@documind/web` |
| `pnpm test` | Runs Vitest suites across `packages/validation`, `apps/api`, and `apps/web` |
| `pnpm test:e2e` | Runs Playwright end-to-end suite |
