# VPS Deployment Guide — DocuMind AI

## 1. Development vs. Production Configuration Differences

| Aspect | Development (`pnpm dev:infra` + `pnpm dev`) | Production (`docker-compose.yml`) |
| :--- | :--- | :--- |
| **Exposed Ports** | `127.0.0.1` binds `5432`, `6379`, `9000`, `9001` via `docker-compose.dev-infra.yml` plus `:4000`, `:5173`, `:8000` | Only Nginx (`80` / `443` with TLS) is exposed; Postgres, Redis, MinIO, AI service, API, and Worker remain on the private `internal` Docker network |
| **Secrets Validation** | Placeholder `change_me_*` defaults allowed in `NODE_ENV=development` | `NODE_ENV=production` rejects any `change_me_*` secrets at startup (`apps/api/src/config/env.ts`) |
| **Webhook SSRF Guard** | Allows `http://localhost` for local testing (still blocks `169.254.169.254` and internal hostnames) | Requires public `https://` URLs and blocks loopback/RFC-1918 IPs |
| **Database Migrations** | Run manually via `pnpm db:migrate` | `migrate` service in `docker-compose.yml` runs `prisma migrate deploy` automatically before `api` and `worker` start |

---

## 2. Server Preparation (Ubuntu 24.04 LTS)
1. Provision a Linux VPS (minimum 2 vCPU, 4 GB RAM recommended).
2. Install Docker Engine and Docker Compose plugin (`docker compose version`).
3. Configure UFW firewall so only `22` (SSH), `80` (HTTP), and `443` (HTTPS) are open.

## 3. Environment Setup
1. Clone the repository and run `bash scripts/setup.sh` (or copy `.env.example` to `.env` and populate strong random secrets).
2. Set `NODE_ENV=production`, `FRONTEND_URL=https://your-domain.com`, strong `POSTGRES_PASSWORD`, `MINIO_SECRET_KEY`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `WEBHOOK_ENCRYPTION_KEY`, `INTERNAL_SERVICE_TOKEN`, and `GEMINI_API_KEY`.

## 4. Build, Migrate & Launch
```bash
docker compose up --build -d
```
The `migrate` service automatically waits for `postgres` health, runs `prisma migrate deploy`, and exits `0` before `api` and `worker` start.

## 5. HTTPS with Nginx & Certbot
Terminate TLS in front of `infra/nginx/nginx.conf` (or mount `/etc/letsencrypt` into the `nginx` container and add a `listen 443 ssl;` server block with HTTP-to-HTTPS redirect).

## 6. Rolling Updates & Rollback
- **Update:** `git pull && docker compose up --build -d`
- **Rollback:** Check out the previous Git tag/commit, rebuild containers, and restore the pre-upgrade database backup via `./infra/scripts/restore.sh` if needed.
