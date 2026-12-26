#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${1:-./backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

echo "Backing up PostgreSQL database..."
docker compose exec -T postgres pg_dump -U "${POSTGRES_USER:-documind}" "${POSTGRES_DB:-documind}" \
  | gzip > "${BACKUP_DIR}/postgres_${TIMESTAMP}.sql.gz"

echo "Backup written to ${BACKUP_DIR}/postgres_${TIMESTAMP}.sql.gz"
