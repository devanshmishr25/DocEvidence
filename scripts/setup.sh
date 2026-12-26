#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo ""
echo "=== DocuMind AI Automated Setup (Linux/macOS) ==="

for cmd in node pnpm python3; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "[ERROR] '$cmd' is required but not installed." >&2
    exit 1
  fi
done

echo "[OK] Node $(node --version) | pnpm $(pnpm --version) | $(python3 --version)"

DOCKER_RUNNING=0
if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  DOCKER_RUNNING=1
  echo "[OK] Docker daemon is running."
else
  echo "[WARN] Docker is not installed or daemon is not running; infra startup skipped."
fi

# Check ports
for port in 80 4000 5173 8000 5432 6379 9000; do
  if command -v lsof >/dev/null 2>&1 && lsof -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
    echo "[INFO] Port $port is currently in use."
  fi
done

# Create .env if missing (never overwrite)
if [ ! -f ".env" ]; then
  echo "Creating .env from .env.example with generated random secrets..."
  cp .env.example .env

  gen_hex() {
    python3 -c "import secrets; print(secrets.token_hex($1))"
  }

  PG_PASS="$(gen_hex 16)"
  MINIO_PASS="$(gen_hex 16)"
  JWT_ACCESS="$(gen_hex 32)"
  JWT_REFRESH="$(gen_hex 32)"
  WH_KEY="$(gen_hex 32)"
  INT_TOK="$(gen_hex 24)"

  python3 - "$PG_PASS" "$MINIO_PASS" "$JWT_ACCESS" "$JWT_REFRESH" "$WH_KEY" "$INT_TOK" <<'PY'
import sys
from pathlib import Path
p = Path(".env")
text = p.read_text(encoding="utf-8")
repls = [
    ("change_me_postgres_password", sys.argv[1]),
    ("change_me_minio_secret_key", sys.argv[2]),
    ("change_me_min_32_chars_access_secret_key_dev", sys.argv[3]),
    ("change_me_min_32_chars_refresh_secret_key_dev", sys.argv[4]),
    ("change_me_64_hex_webhook_encryption_key_replace_via_setup_script", sys.argv[5]),
    ("change_me_internal_ai_service_shared_secret", sys.argv[6]),
]
for old, new in repls:
    text = text.replace(old, new)
p.write_text(text, encoding="utf-8")
PY
  echo "[OK] Created .env with random secrets."
else
  echo "[OK] Existing .env preserved."
fi

echo "Installing Node workspace dependencies..."
pnpm install
pnpm rebuild
pnpm --filter @documind/api db:generate

echo "Building shared packages, API, and frontend..."
pnpm --filter @documind/contracts build
pnpm --filter @documind/validation build
pnpm --filter @documind/api build
pnpm --filter @documind/web build

echo "Setting up Python AI service virtual environment..."
AI_DIR="$ROOT_DIR/services/ai-service"
if [ ! -x "$AI_DIR/.venv/bin/python" ]; then
  python3 -m venv "$AI_DIR/.venv"
fi
"$AI_DIR/.venv/bin/python" -m pip install -e "$AI_DIR[dev]"

if [ "$DOCKER_RUNNING" -eq 1 ]; then
  echo "Starting Postgres, Redis, and MinIO via Docker Compose..."
  docker compose -f docker-compose.yml -f docker-compose.dev-infra.yml up -d postgres redis minio minio-init
  echo "Waiting for infrastructure health checks..."
  for _ in $(seq 1 45); do
    PG_H="$(docker inspect --format '{{.State.Health.Status}}' documind-postgres 2>/dev/null || echo starting)"
    RD_H="$(docker inspect --format '{{.State.Health.Status}}' documind-redis 2>/dev/null || echo starting)"
    MN_H="$(docker inspect --format '{{.State.Health.Status}}' documind-minio 2>/dev/null || echo starting)"
    if [ "$PG_H" = "healthy" ] && [ "$RD_H" = "healthy" ] && [ "$MN_H" = "healthy" ]; then
      break
    fi
    sleep 2
  done
  node scripts/db-ready.mjs
  pnpm db:migrate
  echo "[OK] Infrastructure healthy and migrations applied."
fi

echo ""
echo "=== Setup Complete ==="
echo "Next steps:"
echo "  1. Add GEMINI_API_KEY in .env for live AI extraction."
echo "  2. Run 'pnpm doctor' to verify environment health."
echo "  3. Run 'pnpm dev' (after 'pnpm dev:infra') or 'docker compose up --build -d'."
