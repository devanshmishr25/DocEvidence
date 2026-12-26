# Software Requirements Specification (SRS) — DocuMind AI

> **Document Status:** Codebase Implemented (Pending Live Infrastructure Execution for DB/Redis/MinIO/Gemini/E2E)

---

## 1. Functional Requirements & Implementation Status

### 1.1 Public Website & Authentication (`FR-AUTH`)
| ID | Requirement | Target Phase | Code Status |
| :--- | :--- | :--- | :--- |
| FR-AUTH-01 | Public marketing routes (`/`, `/about`, `/product`, `/solutions`, `/pricing`, `/docs`) with light-theme responsive layout and clear navigation. | Phase 1 / 2 | Implemented (`apps/web`) |
| FR-AUTH-02 | User registration with email, password (hashed via bcryptjs), name, and Zod input validation. | Phase 2 | Implemented (`apps/api`, `apps/web`) |
| FR-AUTH-03 | Login issuing short-lived JWT access token + secure HTTP-only refresh token rotation. | Phase 2 | Implemented (`apps/api`, `apps/web`) |
| FR-AUTH-04 | Password recovery (`Forgot Password` & `Reset Password`) using time-limited single-use hashed tokens. | Phase 2 | Implemented (`apps/api`, `apps/web`) |
| FR-AUTH-05 | Logout invalidating active refresh token session. | Phase 2 | Implemented (`apps/api`, `apps/web`) |

### 1.2 Multi-Tenancy & RBAC (`FR-ORG`)
| ID | Requirement | Target Phase | Code Status |
| :--- | :--- | :--- | :--- |
| FR-ORG-01 | Users can create organizations and switch active organization context. | Phase 2 | Implemented (`apps/api`, `apps/web`) |
| FR-ORG-02 | Role-based access control supporting `OWNER`, `ADMIN`, `MEMBER`, and `REVIEWER`. | Phase 2 | Implemented (`apps/api`, `apps/web`) |
| FR-ORG-03 | Team member management and role updates restricted to `OWNER`/`ADMIN`. | Phase 7 | Implemented (`apps/api`, `apps/web`) |
| FR-ORG-04 | Every database query and object storage lookup for tenant resources enforces `organizationId` scoping. | Phase 2+ | Implemented (`apps/api`) |

### 1.3 Document Management (`FR-DOC`)
| ID | Requirement | Target Phase | Code Status |
| :--- | :--- | :--- | :--- |
| FR-DOC-01 | Upload single or multiple files (`PDF`, `PNG`, `JPG/JPEG`) with MIME, extension, magic-byte, and max-size validation. | Phase 3 | Implemented (`apps/api`, `apps/web`) |
| FR-DOC-02 | Store binary files in private MinIO object storage under server-generated UUID keys. | Phase 3 | Implemented (`apps/api`) |
| FR-DOC-03 | Compute SHA-256 content checksum to detect duplicate uploads within an organization. | Phase 3 | Implemented (`apps/api`) |
| FR-DOC-04 | List, search, filter, preview, download, and delete documents per RBAC. | Phase 3 | Implemented (`apps/api`, `apps/web`) |

### 1.4 Asynchronous Processing & Real-Time Status (`FR-JOB`)
| ID | Requirement | Target Phase | Code Status |
| :--- | :--- | :--- | :--- |
| FR-JOB-01 | Processing jobs execute asynchronously via Redis + BullMQ workers. | Phase 3 / 4 | Implemented (`apps/api/src/worker.ts`) |
| FR-JOB-02 | Lifecycle states: `UPLOADED`, `QUEUED`, `PROCESSING`, `VALIDATION_PENDING`, `REVIEW_REQUIRED`, `COMPLETED`, `FAILED`. | Phase 3 / 4 | Implemented (`packages/contracts`, `apps/api`) |
| FR-JOB-03 | Track job ID, current stage, timestamps, duration, attempt count, and sanitized error details. | Phase 3 / 4 | Implemented (`apps/api`, `apps/web`) |
| FR-JOB-04 | Retry eligible `FAILED` jobs with idempotency protection. | Phase 4 / 5 | Implemented (`apps/api`, `apps/web`) |
| FR-JOB-05 | Broadcast real-time status updates over Socket.IO to authenticated members of the owning organization only. | Phase 3 / 4 | Implemented (`apps/api`, `apps/web`) |

### 1.5 AI Extraction, Validation & Evidence (`FR-AI`)
| ID | Requirement | Target Phase | Code Status |
| :--- | :--- | :--- | :--- |
| FR-AI-01 | Modular `AIProvider` interface with `GeminiProvider` and explicit errors when key/quota unavailable. | Phase 4 | Implemented (`services/ai-service`) |
| FR-AI-02 | Document classification precheck + PyMuPDF/Tesseract OCR fallback. | Phase 4 | Implemented (`services/ai-service`) |
| FR-AI-03 | Schema-constrained structured invoice extraction with explicit `null` representation. | Phase 4 | Implemented (`services/ai-service`) |
| FR-AI-04 | Evidence metadata (`sourcePage`, `supportingText`, `confidenceNote`) without fabricating scores. | Phase 4 | Implemented (`services/ai-service`, `apps/api`) |
| FR-AI-05 | Deterministic backend validation engine (`@documind/validation`). | Phase 5 | Implemented (`packages/validation`, `apps/api`) |
| FR-AI-06 | Synthetic evaluation suite (`app/evaluation/evaluator.py` + `dataset.json`). | Phase 4 / 6 | Implemented (`services/ai-service`) |

### 1.6 Human-in-the-Loop Review & Audit (`FR-REV`)
| ID | Requirement | Target Phase | Code Status |
| :--- | :--- | :--- | :--- |
| FR-REV-01 | Side-by-side document preview and structured field editor preserving immutable extraction versions. | Phase 5 | Implemented (`apps/api`, `apps/web`) |
| FR-REV-02 | Review queue listing documents needing human attention; never auto-marking AI output as approved. | Phase 5 | Implemented (`apps/api`, `apps/web`) |
| FR-REV-03 | Approve or reject extraction with comments and full decision history. | Phase 5 | Implemented (`apps/api`, `apps/web`) |
| FR-REV-04 | Record security-sensitive and review actions in `AuditLog`. | Phase 5 | Implemented (`apps/api`, `apps/web`) |

### 1.7 Analytics, Search, Developer API & Webhooks (`FR-DEV`)
| ID | Requirement | Target Phase | Code Status |
| :--- | :--- | :--- | :--- |
| FR-DEV-01 | Analytics dashboard computed strictly from stored DB records. | Phase 7 | Implemented (`apps/api`, `apps/web`) |
| FR-DEV-02 | Tenant-scoped semantic search & multi-doc Q&A with keyword fallback. | Phase 6 | Implemented (`apps/api`, `apps/web`) |
| FR-DEV-03 | API key lifecycle: one-time plaintext display, SHA-256 hash + prefix, revocation, usage logs. | Phase 7 | Implemented (`apps/api`, `apps/web`) |
| FR-DEV-04 | Webhook endpoint CRUD, HMAC-SHA256 delivery worker, retries, and attempt logs. | Phase 7 | Implemented (`apps/api`, `apps/web`) |
