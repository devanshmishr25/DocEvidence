# DocuMind AI

Enterprise-style, self-hostable **AI Document Intelligence & Processing SaaS Platform** built with React, TypeScript, Express, Prisma, PostgreSQL (`pgvector`), Redis/BullMQ, MinIO, Socket.IO, and a Python FastAPI AI/OCR service powered by Google Gemini and Tesseract.

---

## First-Time Setup (Windows PowerShell)

Prerequisites: **Node.js `>=22`**, **`pnpm@10`**, **Python `>=3.11`**, and **Docker Desktop** (for PostgreSQL, Redis, and MinIO).

1. **Run the automated setup script** (creates `.env` with random secrets without overwriting existing `.env`, installs Node & Python dependencies, builds packages/apps, and starts Docker infra + migrations if Docker is running):
   ```powershell
   .\scripts\setup.ps1
   ```
   *(Or on Linux/macOS: `bash scripts/setup.sh`, or cross-platform: `pnpm setup`.)*
2. **Add your Google Gemini API key** in `.env`:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
   *(All other required app secrets are generated automatically by `setup.ps1`.)*
3. **Run system diagnostics**:
   ```powershell
   pnpm doctor
   ```
4. **Start the application**:
   - **Local dev mode (recommended for development):**
     ```powershell
     pnpm dev:infra   # Starts PostgreSQL, Redis, MinIO on 127.0.0.1
     pnpm dev         # Starts AI service, API, BullMQ worker, and Vite web app
     ```
     Open `http://localhost:5173`.
   - **Full containerized stack (Docker Compose + Nginx):**
     ```powershell
     docker compose up --build -d
     ```
     Open `http://localhost`.
5. **Optional dev seed user** (`admin@documind.local` / `DocuMindDev123!`, blocked in production):
   ```powershell
   pnpm db:seed
   ```

---

## One-Command Root Scripts

| Command | Purpose |
| :--- | :--- |
| `pnpm setup` | Runs `scripts/setup.ps1` (Windows) or `scripts/setup.sh` (Linux/macOS) |
| `pnpm dev:infra` | Starts PostgreSQL, Redis, and MinIO on `127.0.0.1` via `docker-compose.dev-infra.yml` |
| `pnpm dev` | Starts local AI service, API, worker, and Vite frontend (skips if Docker app containers are already running) |
| `pnpm doctor` | Checks `.env`, Node/pnpm, Python `.venv`, Prisma Client, frontend build, Postgres, Redis, MinIO, AI health, and API health |
| `pnpm db:migrate` | Applies repeatable Prisma migrations (`prisma migrate deploy`) |
| `pnpm db:seed` | Seeds development sample user & organization (`NODE_ENV !== 'production'`) |
| `pnpm typecheck` | Runs TypeScript `--noEmit` across all workspaces |
| `pnpm build` | Builds `@documind/contracts`, `@documind/validation`, `@documind/api`, and `@documind/web` |
| `pnpm test` | Runs Vitest suites across `packages/validation`, `apps/api`, and `apps/web` |
| `pnpm test:e2e` | Runs Playwright end-to-end suite (requires full running stack) |
| `pnpm down` | Stops Docker Compose services (`docker compose down`) |

---

## Core Capabilities

- **Public Marketing Website & Auth:** Light-theme B2B SaaS website (`/`, `/about`, `/product`, `/solutions`, `/pricing`, `/docs`) plus JWT + rotating HttpOnly refresh token authentication.
- **Multi-Tenant Organization Isolation & RBAC:** `OWNER`, `ADMIN`, `MEMBER`, and `REVIEWER` roles with repository-level `organizationId` scoping and `AuditLog` tracking.
- **Secure Document Management:** PDF/PNG/JPEG upload with magic-byte verification, SHA-256 duplicate detection, private MinIO S3 storage, and authorized preview/download streaming.
- **Asynchronous AI & OCR Pipeline:** BullMQ worker (`apps/api`) -> Python FastAPI (`services/ai-service`) using PyMuPDF + Tesseract OCR fallback + schema-constrained Google Gemini extraction + prompt-injection isolation.
- **Deterministic Validation, Review & Exports:** Verifies line-item arithmetic, subtotal + tax = total, dates, currency, GSTIN format, and duplicate invoice numbers; routes exceptions to the Review Queue with side-by-side preview, immutable extraction versioning, approval/rejection, and **JSON + CSV export**.
- **RAG Search & Developer Integrations:** Tenant-scoped semantic/keyword search, multi-document Q&A with citations, SHA-256 hashed API keys (`dmk_live_...`), HMAC-SHA256 signed webhooks with SSRF host guards, and database-derived analytics.
