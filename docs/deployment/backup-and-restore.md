# Backup & Restore Guide — DocuMind AI

## 1. PostgreSQL Backup
Run the provided backup script on the host:
```bash
./infra/scripts/backup.sh ./backups
```
Schedule daily cron backups and copy `.sql.gz` archives off-server (e.g., encrypted object storage).

## 2. MinIO Object Storage Backup
Sync the MinIO volume (`minio_data`) or mirror the `documind-private` bucket using `mc mirror` to a remote S3-compatible bucket.

## 3. PostgreSQL Restore
```bash
./infra/scripts/restore.sh ./backups/postgres_YYYYMMDD_HHMMSS.sql.gz
```
Always test restores into a staging container periodically to confirm archive integrity.
