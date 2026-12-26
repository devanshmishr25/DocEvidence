# Development Roadmap — DocuMind AI

> **Document Status:** Phase 0 — Master Engineering Plan

Each phase is executed sequentially as an engineering milestone with explicit acceptance criteria, tests, documentation updates, and a mentorship review.

| Phase | Milestone Name | Primary Deliverables | Key Verification Gate |
| :--- | :--- | :--- | :--- |
| **Phase 0** | **Discovery & Planning** *(Current)* | PRD, SRS, System Architecture, Component & Sequence Diagrams, ER Diagram & DB Design, API Spec, Security Design, ADRs, Learning Roadmap. | User review & sign-off on architecture and docs. |
| **Phase 1** | **Foundation** | Monorepo (`pnpm-workspace.yaml`), `apps/web` (React/Vite/TS/Tailwind), `apps/api` (Express/TS/Prisma), `services/ai-service` (FastAPI/Python), `packages/*`, `docker-compose.yml` (Postgres, Redis, MinIO), health checks, linting, `README.md`. | All services boot locally; `/health` checks pass for API & AI service; lint/typecheck pass. |
| **Phase 2** | **Auth & SaaS Foundation** | Register, login, refresh/logout, password recovery, org creation/switching, memberships, RBAC (`Owner`, `Admin`, `Member`, `Reviewer`), protected frontend routes, marketing shell + auth pages. | Unit + Supertest integration tests for auth, RBAC, and tenant isolation pass. |
| **Phase 3** | **Document Management** | Multi-file upload, magic-byte/MIME/size validation, SHA-256 deduplication, private MinIO storage, Prisma document records, listing/filtering, authenticated preview & download, delete, initial job creation. | Integration tests verify upload, storage isolation, download auth, and forbidden cross-org access. |
| **Phase 4** | **AI Pipeline** | BullMQ worker + Redis queue, Python FastAPI pipeline (Gemini provider + Tesseract OCR fallback), document classifier, invoice Pydantic schema, evidence metadata, Socket.IO progress events, synthetic invoice eval script. | Pytest + API worker tests pass; real/eval runs produce verified structured JSON & measured eval output. |
| **Phase 5** | **Review & Workflow** | Deterministic backend validation engine (totals, tax, line items, dates, duplicates), side-by-side extraction editor, extraction versioning, human review queue, approve/reject, audit logs, JSON export. | Unit tests for all validation rules + integration tests for review & audit + Playwright E2E core journey. |
| **Phase 6** | **Advanced AI (RAG)** | PostgreSQL `pgvector` schema & embeddings, document chunking, tenant-filtered semantic search, multi-document Q&A with strict citation & prompt-injection guardrails, expanded evaluation. | Integration tests prove semantic retrieval never leaks across organizations. |
| **Phase 7** | **Developer & Enterprise Features** | Hashed API keys + usage logs, HMAC-signed webhooks + delivery history, rate limiting, real DB-backed analytics charts, team invitations & management, org/user settings. | API key auth, webhook signature/retry, and analytics integration tests pass. |
| **Phase 8** | **Production Readiness & Deployment** | Full Playwright E2E suite, production Dockerfiles, Nginx reverse proxy + HTTPS guide, GitHub Actions CI, structured logging, backup/restore scripts & docs, VPS runbooks. | Full CI pipeline green; production compose smoke-tested; runbooks & docs synchronized. |

---

## Learning Integration Per Milestone
Every milestone includes:
1. Pre-implementation briefing (goal, files, data flow, dependencies, acceptance criteria).
2. Post-implementation walkthrough (code explanation, executed test output, docs sync).
3. Mentorship deep-dive & 3–5 practical knowledge-check questions before advancing.
