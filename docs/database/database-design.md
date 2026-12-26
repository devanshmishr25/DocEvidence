# Database Design — DocuMind AI

> **Document Status:** Phase 0 — Proposed Specification  
> **Engine:** PostgreSQL 16 + `pgvector` extension (activated in Phase 6)  
> **ORM:** Prisma ORM (`apps/api/src/database`)

---

## 1. Core Design Principles

1. **No Binary Blobs in PostgreSQL:** Raw uploaded PDFs and images are stored in private **MinIO** object storage. PostgreSQL stores only `storageKey` (e.g., `orgs/<orgId>/docs/<docId>/<versionId>`), `sha256Checksum`, `mimeType`, and `fileSizeBytes`.
2. **Strict Tenant Scoping (`organizationId`):** Every organization-owned table (`Document`, `ProcessingJob`, `Extraction`, `Review`, `AuditLog`, `ApiKey`, `WebhookEndpoint`, `WebhookDelivery`) carries a non-null `organizationId` foreign key. Repositories always require `organizationId` in queries.
3. **Immutable History & Versioning:**
   - Re-uploads create a new `DocumentVersion`.
   - Human edits or re-extractions create a new `Extraction` version (`versionNumber`, `isCurrent`) rather than overwriting AI output silently.
   - `Review` and `AuditLog` are append-only.
4. **Honest Evidence & Confidence Storage:** `ExtractedField` stores `sourcePage`, `supportingText`, `boundingBox` (nullable), `isUncertain`, and `confidenceNote` (e.g., `"model_reported"` or `"unknown"`—never synthetic percentages).

---

## 2. Core Tables Summary

| Entity | Purpose | Key Constraints |
| :--- | :--- | :--- |
| `Organization` | Tenant boundary | Unique `slug` |
| `User` | Global user account | Unique `email` |
| `Membership` | User-to-Org join with role (`OWNER`, `ADMIN`, `MEMBER`, `REVIEWER`) | Unique `(organizationId, userId)` |
| `RefreshSession` *(Phase 2)* | Hashed refresh tokens for rotation & revocation | Unique `tokenHash`, indexed `userId` |
| `Document` | Logical document container | Indexed `(organizationId, status, createdAt)` |
| `DocumentVersion` | Specific file upload revision | Unique `(documentId, versionNumber)` |
| `ProcessingJob` | Async pipeline execution & stage telemetry | Indexed `(organizationId, status)`, unique `queueJobId` |
| `Extraction` | Structured result snapshot from AI or human edit | Unique `(documentId, versionNumber)` |
| `ExtractedField` | Flattened queryable field + evidence per extraction | Indexed `(extractionId, fieldPath)` |
| `Review` | Human decision (`APPROVED`/`REJECTED`) + diff + comment | Indexed `(organizationId, extractionId)` |
| `AuditLog` | Compliance trail of auth, upload, review, key, webhook events | Indexed `(organizationId, createdAt)` |
| `ApiKey` | Developer API credentials (SHA-256 hashed) | Unique `keyHash`, indexed `(organizationId, revokedAt)` |
| `WebhookEndpoint` | Outbound event subscriptions | Indexed `(organizationId, isActive)` |
| `WebhookDelivery` | Delivery attempts, HTTP status, retry state | Indexed `(webhookEndpointId, status, createdAt)` |

---

## 3. Indexing Strategy

- **Tenant-First Composite Indexes:** Lead multi-column indexes with `organizationId` (e.g., `(organizationId, status, createdAt DESC)` on `Document` and `ProcessingJob`) so tenant-filtered list queries and dashboards use index scans.
- **Duplicate Detection Index:** `(organizationId, sha256Checksum)` on `DocumentVersion` (or joined via `Document`) to flag duplicate uploads quickly.
- **Auth & API Key Hot Paths:** Unique index on `User(email)` and `ApiKey(keyHash)` for O(1)/B-tree lookups without scanning revoked keys.
- **Vector Index (Phase 6):** HNSW index on `DocumentChunk(embedding)` paired with pre/post `organizationId` filtering.

---

## 4. Migration Strategy

- All schema changes use version-controlled **Prisma Migrate** (`prisma migrate dev` locally, `prisma migrate deploy` in production).
- Never edit applied migration files; create additive forward migrations.
- Maintain a seed script (`prisma/seed.ts`) for local development only—never auto-run demo seeds in production.
