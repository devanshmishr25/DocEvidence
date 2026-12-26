# Learning Roadmap — DocuMind AI

> **Document Status:** Updated alongside full codebase implementation

Track your mastery of every implemented subsystem. Check off each item after reading the referenced source files and answering the interview questions.

---

## Mastery Checklist & Code References

- [ ] **Monorepo & Contracts (`packages/contracts`, `packages/config`)**
  - Inspect [common.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/packages/contracts/src/common.ts) and [invoice.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/packages/contracts/src/invoice.ts).
  - Understand how Zod schemas prevent API/UI drift without codegen.
- [ ] **Auth, Sessions & Multi-Tenant RBAC (`apps/api/src/modules/auth`, `organizations`, `memberships`)**
  - Inspect [auth.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/middleware/auth.ts) and [auth.service.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/modules/auth/auth.service.ts).
  - Explain why access JWTs stay short-lived in memory while refresh tokens rotate as SHA-256 hashes in HttpOnly cookies.
- [ ] **Secure File Ingestion & Private Storage (`apps/api/src/modules/documents`, `common/file-magic.ts`, `config/storage.ts`)**
  - Explain why magic-byte checks beat trusting `Content-Type`, and why MinIO keys replace DB `bytea`.
- [ ] **Async Queue & Real-Time Updates (`apps/api/src/jobs`, `worker.ts`, `server.ts`)**
  - Trace how BullMQ jobs, Redis pub/sub, and Socket.IO org rooms (`org:{orgId}`) decouple uploads from AI latency.
- [ ] **Python AI Service & Prompt Injection Defense (`services/ai-service`)**
  - Inspect [gemini_provider.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/providers/gemini_provider.py), [tesseract_ocr.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/ocr/tesseract_ocr.py), and [security.py](file:///c:/Users/hp/OneDrive/Desktop/Docmind/services/ai-service/app/core/security.py).
  - Explain retryable vs non-retryable AI errors, OCR fallback, and untrusted document isolation.
- [ ] **Deterministic Validation & HITL Review (`packages/validation`, `apps/api/src/modules/extraction`, `reviews`)**
  - Inspect [invoice-validator.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/packages/validation/src/invoice-validator.ts) and [reviews.service.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/modules/reviews/reviews.service.ts).
  - Explain why AI outputs are never auto-marked `APPROVED` and how immutable `Extraction` versions work.
- [ ] **RAG, Developer API Keys & Webhooks (`search`, `api-keys`, `webhooks`)**
  - Inspect [crypto.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/common/crypto.ts) and [webhooks.dispatcher.ts](file:///c:/Users/hp/OneDrive/Desktop/Docmind/apps/api/src/modules/webhooks/webhooks.dispatcher.ts).
  - Explain one-time API key display, AES-256-GCM secret storage, and HMAC webhook signatures.
