# Technology Explanations — DocuMind AI

> **Document Status:** Phase 0 — Core Stack Reference (Expanded at each milestone)

This guide explains the core technologies chosen for DocuMind AI using the 10-point engineering framework.

---

## 1. pnpm Workspaces (Monorepo)
- **What:** Package manager supporting multi-package repositories (`apps/*`, `packages/*`) via `pnpm-workspace.yaml`.
- **Why:** Shares TypeScript types, Zod validation schemas (`packages/contracts`), and lint/TS configs (`packages/config`) between `apps/web` and `apps/api` without publishing npm packages.
- **Alternative:** Separate Git repos (causes schema drift) or Turborepo/Nx (can be layered later if build caching is needed, not required on day one).

## 2. React + TypeScript + Vite + Tailwind + TanStack Query + React Hook Form + Zod
- **What:** Modern SPA stack where React Hook Form + Zod handle client form validation, and TanStack Query manages server-state caching, loading/error states, and invalidation.
- **Why:** Separates **server state** (documents, jobs, extractions) from minimal **UI state** (modals, active tab), avoiding bloated Redux boilerplate.
- **Failure / Debugging:** Stale caches are debugged via React Query Devtools; mismatched API shapes are caught at compile time via `packages/contracts`.

## 3. Node.js + Express + TypeScript + Prisma + PostgreSQL
- **What:** Modular monolith HTTP API + ORM (`Prisma`) backed by PostgreSQL.
- **Why:** Prisma gives type-safe queries and reproducible migrations (`prisma migrate`), while Express keeps middleware (auth, RBAC, rate limits, error handling) explicit and easy to understand for interviews.
- **Alternative:** NestJS (heavier DI boilerplate) or raw SQL (slower schema evolution for MVP).

## 4. Redis + BullMQ + Socket.IO
- **What:** In-memory data store (`Redis`) powering a persistent job queue (`BullMQ`) and WebSocket push notifications (`Socket.IO`).
- **Why:** Decouples fast HTTP upload responses from slow (2–15s) AI inference, adds automatic exponential-backoff retries, and pushes real-time progress without client polling loops.
- **Failure Mode:** If Redis restarts without persistence or worker crashes mid-job, BullMQ stalled-job recovery + our DB state checks prevent duplicate extractions.

## 5. MinIO (S3-Compatible Object Storage)
- **What:** Self-hostable object storage implementing the AWS S3 API.
- **Why:** Keeps multi-MB PDFs/images out of PostgreSQL (`bytea`), keeping DB backups small and allowing zero-code migration to AWS S3 / Cloudflare R2 later.

## 6. Python + FastAPI + Pydantic + Google Gemini + Tesseract OCR
- **What:** Typed async Python service handling document classification, multimodal Gemini structured extraction, and local Tesseract OCR fallback.
- **Why:** Gemini can inspect both native PDFs and scanned invoice images directly, while Tesseract provides local OCR fallback/text cross-checking, and Pydantic v2 strictly validates JSON structure before returning to Node.
- **Security:** Documents are untrusted input—never concatenated into privileged instructions or given tool execution access.
