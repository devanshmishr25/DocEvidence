# AGENTS.md — DocuMind AI Engineering Conventions

## Architecture Boundaries
- `apps/web`: React + TypeScript + Vite + Tailwind CSS + TanStack Query + React Hook Form + Zod. Never embed API secrets or bypass backend authorization.
- `apps/api`: Node.js + Express + TypeScript modular monolith (`routes -> controller -> service -> repository`). Every tenant-scoped repository query MUST filter by `organizationId`.
- `services/ai-service`: Python + FastAPI + Pydantic v2 + Gemini SDK + Tesseract OCR. Communicates only with `apps/api` over internal network using `X-Internal-Service-Token`.
- `packages/contracts`: Shared TypeScript interfaces & Zod schemas across web and api.
- `packages/validation`: Shared deterministic invoice validation engine.

## Security & Quality Rules
1. Never store raw binary files in PostgreSQL; use private MinIO storage.
2. Treat all uploaded documents as untrusted input against prompt injection and MIME spoofing.
3. Never fabricate confidence scores, test outputs, or AI extractions.
4. Keep `docs/` synchronized with implemented behavior.
