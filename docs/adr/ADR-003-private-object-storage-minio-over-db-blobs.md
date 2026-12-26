# ADR-003: Private Object Storage (MinIO) Over PostgreSQL Binary Blobs

- **Status:** Accepted (Phase 0)
- **Date:** 2026-12-20

## Context
Users upload multi-megabyte PDFs and high-resolution invoice images that must be stored durably, versioned, previewed in the browser, and passed to the AI service without exposing internal filesystem paths.

## Decision
Store all binary document files in **private MinIO (S3-compatible) object storage** under server-generated UUID keys, and store only metadata, checksums, and object keys in PostgreSQL.

## Alternatives Considered
1. **PostgreSQL `bytea` Columns:** Bloats database backups, slows replication/vacuums, and wastes expensive DB RAM.
2. **Local Disk Folder (`uploads/`):** Breaks horizontal scaling/container restarts unless carefully volume-mounted and lacks S3-compatible presigned URL semantics.

## Consequences & Trade-offs
- **Pros:** Small, fast PostgreSQL backups; S3-compatible API makes migrating to AWS S3/GCS/R2 trivial in production; private bucket prevents unauthenticated direct file access.
- **Cons:** Requires MinIO container in local/VPS setups and coordinated cleanup when documents are deleted.
