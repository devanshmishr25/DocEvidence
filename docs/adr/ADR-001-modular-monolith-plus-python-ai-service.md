# ADR-001: Modular Monolith Backend + Dedicated Python AI Service

- **Status:** Accepted (Phase 0)
- **Date:** 2026-12-20

## Context
DocuMind AI requires both robust SaaS platform capabilities (auth, RBAC, multi-tenant Postgres/Prisma, BullMQ queues, webhooks, WebSockets) and AI/OCR capabilities (Google Gemini SDK, Tesseract OCR, PDF rasterization, Pydantic structured validation, Python evaluation benchmarks).

## Decision
Build the primary backend (`apps/api`) as a **TypeScript/Express modular monolith** and isolate AI/OCR compute into a single **Python FastAPI service (`services/ai-service`)**.

## Alternatives Considered
1. **All-Node.js Backend:** Fewer deployments, but weaker native PDF/image/OCR ergonomics and loses Python's standard AI evaluation tooling.
2. **All-Python Backend:** Strong AI tooling, but loses end-to-end TypeScript + Zod contract sharing with `apps/web` and BullMQ's Node ecosystem.
3. **Many Microservices (Auth, Docs, Billing, Review, Analytics):** Massive operational overhead, distributed transactions, and debugging friction with zero justification at this stage.

## Consequences & Trade-offs
- **Pros:** Clear separation between SaaS state (`apps/api`) and stateless AI compute (`services/ai-service`); shared TypeScript contracts in `packages/contracts`; single database transaction boundary in `apps/api`.
- **Cons:** Two runtimes (Node.js + Python) to containerize and monitor; requires an explicit HTTP contract and internal auth token between worker and AI service.
