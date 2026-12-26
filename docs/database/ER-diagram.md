# Entity-Relationship Diagram — DocuMind AI

> **Document Status:** Phase 0 — Proposed Data Model (Prisma schema to be created in Phase 1/2)

```mermaid
erDiagram
    Organization ||--o{ Membership : "has members"
    User ||--o{ Membership : "belongs to"
    Organization ||--o{ Document : "owns"
    User ||--o{ Document : "uploads"
    Document ||--o{ DocumentVersion : "has versions"
    Document ||--o{ ProcessingJob : "processed by"
    DocumentVersion ||--o{ ProcessingJob : "target version"
    ProcessingJob ||--o| Extraction : "produces"
    Document ||--o{ Extraction : "has extractions"
    Extraction ||--o{ ExtractedField : "contains"
    Extraction ||--o{ Review : "reviewed via"
    User ||--o{ Review : "submits"
    Organization ||--o{ AuditLog : "records"
    User ||--o{ AuditLog : "actor"
    Organization ||--o{ ApiKey : "issues"
    Organization ||--o{ WebhookEndpoint : "configures"
    WebhookEndpoint ||--o{ WebhookDelivery : "attempts"

    Organization {
        uuid id PK
        string name
        string slug UK
        jsonb settings
        timestamp createdAt
        timestamp updatedAt
    }

    User {
        uuid id PK
        string email UK
        string passwordHash
        string fullName
        boolean isActive
        timestamp createdAt
        timestamp updatedAt
    }

    Membership {
        uuid id PK
        uuid organizationId FK
        uuid userId FK
        enum role "OWNER|ADMIN|MEMBER|REVIEWER"
        timestamp createdAt
    }

    Document {
        uuid id PK
        uuid organizationId FK
        uuid uploadedById FK
        string title
        enum documentType "INVOICE|UNKNOWN"
        enum status "UPLOADED|PROCESSING|REVIEW_REQUIRED|COMPLETED|APPROVED|REJECTED|FAILED"
        uuid currentVersionId
        timestamp deletedAt
        timestamp createdAt
        timestamp updatedAt
    }

    DocumentVersion {
        uuid id PK
        uuid documentId FK
        int versionNumber
        string originalFilename
        string mimeType
        bigint fileSizeBytes
        string sha256Checksum
        string storageKey
        int pageCount
        timestamp createdAt
    }

    ProcessingJob {
        uuid id PK
        uuid organizationId FK
        uuid documentId FK
        uuid documentVersionId FK
        string queueJobId
        enum status "UPLOADED|QUEUED|PROCESSING|OCR_COMPLETED|EXTRACTION_COMPLETED|VALIDATION_PENDING|REVIEW_REQUIRED|COMPLETED|FAILED"
        int attemptCount
        string errorCode
        string errorMessage
        timestamp startedAt
        timestamp completedAt
        timestamp createdAt
    }

    Extraction {
        uuid id PK
        uuid organizationId FK
        uuid documentId FK
        uuid processingJobId FK
        int versionNumber
        string provider
        string modelName
        string extractionMethod
        jsonb rawNormalizedPayload
        jsonb validationSummary
        boolean isCurrent
        timestamp createdAt
    }

    ExtractedField {
        uuid id PK
        uuid extractionId FK
        string fieldPath
        string fieldValue
        enum valueType "STRING|NUMBER|DATE|CURRENCY|JSON|NULL"
        boolean isUncertain
        string confidenceNote
        int sourcePage
        string supportingText
        jsonb boundingBox
    }

    Review {
        uuid id PK
        uuid organizationId FK
        uuid extractionId FK
        uuid reviewerId FK
        enum decision "APPROVED|REJECTED|CHANGES_REQUESTED"
        text comment
        jsonb fieldChanges
        timestamp createdAt
    }

    AuditLog {
        uuid id PK
        uuid organizationId FK
        uuid actorUserId FK
        string action
        string resourceType
        string resourceId
        jsonb metadata
        string ipAddress
        timestamp createdAt
    }

    ApiKey {
        uuid id PK
        uuid organizationId FK
        uuid createdById FK
        string name
        string keyPrefix
        string keyHash UK
        timestamp lastUsedAt
        timestamp revokedAt
        timestamp expiresAt
        timestamp createdAt
    }

    WebhookEndpoint {
        uuid id PK
        uuid organizationId FK
        string url
        string secretEncrypted
        string[] events
        boolean isActive
        timestamp createdAt
    }

    WebhookDelivery {
        uuid id PK
        uuid organizationId FK
        uuid webhookEndpointId FK
        string eventType
        jsonb payload
        int httpStatus
        int attemptCount
        enum status "PENDING|SUCCEEDED|FAILED"
        timestamp nextRetryAt
        timestamp createdAt
    }
```

> **Planned Phase 6 Extension:** `DocumentChunk` (`id`, `organizationId`, `documentId`, `extractionId`, `pageNumber`, `content`, `embedding vector(768)`, `createdAt`) enabled via PostgreSQL `pgvector`.
