#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: $0 <path-to-postgres-backup.sql.gz>"
  exit 1
fi

BACKUP_FILE="$1"
echo "Restoring PostgreSQL from ${BACKUP_FILE}..."
gunzip -c "$BACKUP_FILE" | docker compose exec -T postgres psql -U "${POSTGRES_USER:-documind}" "${POSTGRES_DB:-documind}"
echo "Restore complete."
