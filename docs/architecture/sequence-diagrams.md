# Sequence Diagrams — DocuMind AI

> **Document Status:** Phase 0 — Proposed Architecture

---

## 1. Document Upload & Asynchronous AI Processing

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Web as apps/web
    participant API as apps/api (HTTP)
    participant MinIO as MinIO (Private)
    participant DB as PostgreSQL
    participant Redis as Redis / BullMQ
    participant Worker as apps/api (Worker)
    participant AI as services/ai-service
    participant Gemini as Google Gemini API

    User->>Web: Select invoice PDF/PNG & click Upload
    Web->>API: POST /api/v1/documents (JWT + X-Org-Id + multipart file)
    API->>API: Validate JWT, Membership/RBAC, MIME, magic bytes, size, SHA-256
    API->>MinIO: PutObject(org/{orgId}/docs/{docId}/{verId})
    API->>DB: Tx: Insert Document, DocumentVersion, ProcessingJob(Queued), AuditLog
    API->>Redis: Enqueue job(jobId, docId, versionId, orgId)
    API-->>Web: 202 Accepted (document + jobId)

    Worker->>Redis: Consume job
    Worker->>DB: Update ProcessingJob -> Processing
    Worker-->>Web: Socket.IO event job:updated (room: org:{orgId})
    Worker->>MinIO: GetObject / short-lived stream
    Worker->>AI: POST /v1/process-invoice (internal secret + file bytes + metadata)
    AI->>AI: Classify document + run Gemini multimodal (or Tesseract OCR fallback)
    AI->>Gemini: Structured extraction request (JSON schema)
    Gemini-->>AI: Structured JSON response
    AI->>AI: Validate with Pydantic + attach evidence metadata
    AI-->>Worker: 200 OK (ExtractionPayload)

    Worker->>Worker: Run deterministic validation engine (totals, tax, dates, duplicates)
    Worker->>DB: Tx: Insert Extraction + ExtractedFields, update job (Completed or Review Required)
    Worker-->>Web: Socket.IO event job:updated (final status)
```

---

## 2. Human-in-the-Loop Review & Approval

```mermaid
sequenceDiagram
    autonumber
    actor Reviewer
    participant Web as apps/web (Review UI)
    participant API as apps/api
    participant MinIO as MinIO
    participant DB as PostgreSQL
    participant Redis as Redis / BullMQ

    Reviewer->>Web: Open item from Review Queue
    Web->>API: GET /api/v1/documents/{id}/extraction
    API->>DB: Verify orgId + fetch latest Extraction & ExtractedFields
    API-->>Web: Structured fields + validation warnings + evidence
    Web->>API: GET /api/v1/documents/{id}/preview
    API->>MinIO: Stream private object (after orgId check)
    API-->>Web: PDF/Image bytes

    Reviewer->>Web: Edit corrected field(s), add comment, click Approve
    Web->>API: POST /api/v1/extractions/{id}/reviews (decision: APPROVED, edits, comment)
    API->>DB: Tx: Create new Extraction version (if edited), insert Review, update Document status -> APPROVED, insert AuditLog
    API->>Redis: Enqueue outbound webhook delivery (document.approved)
    API-->>Web: 200 OK (updated extraction + review record)
```

---

## 3. Authentication & Organization Context Switch

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Web as apps/web
    participant API as apps/api
    participant DB as PostgreSQL

    User->>Web: Submit Login Form
    Web->>API: POST /api/v1/auth/login (email, password)
    API->>DB: Find User + verify Argon2/bcrypt password hash
    API->>DB: Fetch user Memberships + default Organization
    API-->>Web: 200 OK (accessToken + HttpOnly refresh cookie + memberships)
    User->>Web: Switch active Organization in switcher
    Web->>API: POST /api/v1/organizations/{orgId}/switch
    API->>DB: Verify active Membership for (userId, orgId)
    API-->>Web: 200 OK (scoped session/context + role)
```
