# API Specification — DocuMind AI

> **Document Status:** Phase 0 — Proposed REST & WebSocket Contract  
> **Base Path:** `/api/v1`  
> **Content-Type:** `application/json` (except `multipart/form-data` uploads and binary download/preview streams)

---

## 1. Standard Conventions

### 1.1 Authentication & Tenant Context
- **Session Auth:** `Authorization: Bearer <accessToken>` + active organization header `X-Organization-Id: <orgId>` (or org-scoped route parameter).
- **Developer API Auth (Phase 7):** `X-API-Key: dmk_live_<secret>` (already scoped to one organization).
- **OpenAPI Spec:** Generated from Zod schemas / route definitions at `/api/v1/openapi.json` (and Swagger UI in non-production or authenticated docs).

### 1.2 Standard Error Envelope
All `4xx`/`5xx` responses return a consistent JSON structure without leaking stack traces in production:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable description",
    "details": [],
    "requestId": "req_01J..."
  }
}
```

---

## 2. Endpoint Matrix

### 2.1 Health (`/api/v1/health`)
| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public | Liveness & dependency status (DB, Redis, MinIO, AI service reachability) |

### 2.2 Authentication (`/api/v1/auth`)
| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Register user account |
| `POST` | `/api/v1/auth/login` | Public | Issue JWT access token + HttpOnly refresh cookie |
| `POST` | `/api/v1/auth/refresh` | Refresh Cookie | Rotate refresh token and issue new access token |
| `POST` | `/api/v1/auth/logout` | Authenticated | Revoke active refresh session |
| `POST` | `/api/v1/auth/forgot-password` | Public | Generate time-limited reset token (generic response to prevent email enumeration) |
| `POST` | `/api/v1/auth/reset-password` | Public | Verify reset token and update password hash |
| `GET` | `/api/v1/auth/me` | JWT | Current user profile + memberships |

### 2.3 Organizations & Team (`/api/v1/organizations`)
| Method | Path | Roles | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/organizations` | Any authenticated user | Create new org (creator becomes `OWNER`) |
| `GET` | `/api/v1/organizations/:orgId` | Any member | Get org details |
| `PATCH` | `/api/v1/organizations/:orgId` | `OWNER`, `ADMIN` | Update org profile/settings |
| `POST` | `/api/v1/organizations/:orgId/switch` | Any member | Validate membership & return active org context |
| `GET` | `/api/v1/organizations/:orgId/members` | Any member | List organization members |
| `POST` | `/api/v1/organizations/:orgId/invitations` | `OWNER`, `ADMIN` | Invite team member *(Phase 7)* |
| `PATCH` | `/api/v1/organizations/:orgId/members/:memberId` | `OWNER`, `ADMIN` | Update member role *(Phase 7)* |

### 2.4 Documents (`/api/v1/documents`)
*Requires valid JWT + `X-Organization-Id` (or API Key).*
| Method | Path | Roles | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/documents` | `OWNER`, `ADMIN`, `MEMBER` | Upload 1+ PDF/PNG/JPG files → stores in MinIO, returns `202` |
| `GET` | `/api/v1/documents` | All roles | Paginated list with search, `type`, `status` filters |
| `GET` | `/api/v1/documents/:id` | All roles | Document metadata + version info + latest job summary |
| `GET` | `/api/v1/documents/:id/preview` | All roles | Stream inline preview bytes securely from MinIO |
| `GET` | `/api/v1/documents/:id/download` | All roles | Stream attachment download securely from MinIO |
| `DELETE` | `/api/v1/documents/:id` | `OWNER`, `ADMIN` | Soft/hard delete document per policy + audit log |

### 2.5 Processing Jobs (`/api/v1/jobs`)
| Method | Path | Roles | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/documents/:id/process` | `OWNER`, `ADMIN`, `MEMBER` | Start async processing job (`202 Accepted`) |
| `GET` | `/api/v1/jobs` | All roles | List processing jobs with status filter |
| `GET` | `/api/v1/jobs/:jobId` | All roles | Detailed job status, stage, duration, error info |
| `POST` | `/api/v1/jobs/:jobId/retry` | `OWNER`, `ADMIN`, `MEMBER` | Retry eligible `FAILED` job |

### 2.6 Extractions & Reviews (`/api/v1/extractions`, `/api/v1/reviews`)
| Method | Path | Roles | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/documents/:id/extraction` | All roles | Get current extraction, fields, evidence, validation summary |
| `GET` | `/api/v1/documents/:id/extractions` | All roles | List extraction version history |
| `PATCH` | `/api/v1/extractions/:extractionId` | `OWNER`, `ADMIN`, `REVIEWER` | Save edited fields (creates new extraction version) |
| `GET` | `/api/v1/reviews/queue` | `OWNER`, `ADMIN`, `REVIEWER` | List extractions awaiting human review |
| `POST` | `/api/v1/extractions/:extractionId/reviews` | `OWNER`, `ADMIN`, `REVIEWER` | Approve or reject extraction with comment |
| `GET` | `/api/v1/documents/:id/reviews` | All roles | Review decision history |
| `GET` | `/api/v1/documents/:id/export` | All roles | Export approved/current structured JSON |

### 2.7 Analytics, Developer API Keys & Webhooks
| Method | Path | Roles | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/analytics/overview` | All roles | Dashboard counts & status distribution from DB |
| `GET` | `/api/v1/analytics/processing` | All roles | Time-series volume, success/failure, avg duration *(Phase 7)* |
| `GET` | `/api/v1/api-keys` | `OWNER`, `ADMIN` | List API keys (prefix + metadata only) *(Phase 7)* |
| `POST` | `/api/v1/api-keys` | `OWNER`, `ADMIN` | Create API key (plaintext returned once) *(Phase 7)* |
| `DELETE` | `/api/v1/api-keys/:id` | `OWNER`, `ADMIN` | Revoke API key *(Phase 7)* |
| `GET` | `/api/v1/webhooks` | `OWNER`, `ADMIN` | List webhook endpoints *(Phase 7)* |
| `POST` | `/api/v1/webhooks` | `OWNER`, `ADMIN` | Create webhook endpoint *(Phase 7)* |
| `PATCH` | `/api/v1/webhooks/:id` | `OWNER`, `ADMIN` | Update/toggle endpoint *(Phase 7)* |
| `DELETE` | `/api/v1/webhooks/:id` | `OWNER`, `ADMIN` | Delete endpoint *(Phase 7)* |
| `GET` | `/api/v1/webhooks/:id/deliveries` | `OWNER`, `ADMIN` | Inspect delivery attempts & HTTP codes *(Phase 7)* |

---

## 3. Real-Time Socket.IO Events

- **Handshake Auth:** Client sends JWT access token + `organizationId`. Server verifies membership before joining room `org:{organizationId}`.
- **Events Emitted (Server → Client):**
  - `job:status` — `{ jobId, documentId, status, stage, updatedAt, errorMessage? }`
  - `document:updated` — `{ documentId, status }`
