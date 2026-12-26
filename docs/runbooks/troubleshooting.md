# Troubleshooting Runbook — DocuMind AI

## 1. Run `pnpm doctor` First
Run `pnpm doctor` from the repository root to inspect `.env`, Node/pnpm, Python `.venv`, Prisma Client, frontend build, PostgreSQL, Redis, MinIO, AI service, and API health in one command without printing secret values.

## 2. `setup.ps1` / `pnpm install` / `prisma generate` Issues on Windows
- **Execution Policy:** Run `powershell -ExecutionPolicy Bypass -File .\scripts\setup.ps1` (or `pnpm setup`).
- **Missing `pnpm`:** Enable via `corepack enable` or `npm install -g pnpm@10`.
- **Prisma Client missing:** Run `pnpm rebuild` then `pnpm db:generate`.

## 3. Health Endpoint Returns `503 degraded`
Inspect `GET /api/v1/health` JSON `dependencies`:
- `postgres: down`: Ensure `pnpm dev:infra` or Docker Postgres is running and `DATABASE_URL` matches `POSTGRES_PASSWORD`.
- `redis: down`: Check `REDIS_URL` and `docker compose logs redis`.
- `minio: down`: Verify `MINIO_ENDPOINT`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, and `minio-init` completion.
- `aiService: down`: Check `AI_SERVICE_URL` (`http://localhost:8000` locally or `http://ai-service:8000` in Compose) and `services/ai-service` logs.

## 4. Production Startup Aborted: Placeholder Secrets Detected
In `NODE_ENV=production`, `apps/api/src/config/env.ts` blocks startup if any secret starts with `change_me_`. Generate unique values using `.\scripts\setup.ps1` / `bash scripts/setup.sh` or replace them in `.env`.

## 5. Processing Jobs Stay in `QUEUED`
- Confirm the BullMQ worker (`pnpm dev` or `documind-worker` container) is running.
- Inspect worker logs for Redis connection or `INTERNAL_SERVICE_TOKEN` mismatches.

## 6. Jobs Fail with `AI_PROVIDER_NOT_CONFIGURED` or `AI_RATE_LIMIT_EXCEEDED`
- `AI_PROVIDER_NOT_CONFIGURED` (503): `GEMINI_API_KEY` is empty in `.env`. Set a valid key, restart the AI service, and click **Retry** on the failed job.
- `AI_RATE_LIMIT_EXCEEDED` (429): Gemini quota reached. BullMQ retries with exponential backoff; once quota recovers, failed jobs can be retried from Processing Jobs.

## 7. `tesseractAvailable: false` in `/health`
Local OCR fallback requires `tesseract` on `PATH` (pre-installed inside `services/ai-service/Dockerfile`). Native digital PDFs still extract via PyMuPDF and Gemini multimodal.
