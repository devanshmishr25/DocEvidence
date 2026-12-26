# Component Diagram — DocuMind AI

> **Document Status:** Phase 0 — Proposed Architecture

```mermaid
flowchart TB
    User["Browser User (Public / SaaS UI)"]
    ExtApp["External Client App (API Key / Webhook Receiver)"]

    subgraph Edge["Edge / Reverse Proxy"]
        Nginx["Nginx (TLS + Routing)"]
    end

    subgraph Frontend["apps/web (React + Vite + TS)"]
        Marketing["Public Marketing Pages"]
        Dashboard["Authenticated SaaS App"]
        SocketClient["Socket.IO Client"]
    end

    subgraph Backend["apps/api (Node.js + Express + TS)"]
        Router["API v1 Router + Middleware (JWT, RBAC, Org Scope, Rate Limit)"]
        DomainModules["Domain Modules (Auth, Docs, Jobs, Extraction, Reviews, Analytics, Keys, Webhooks)"]
        ValidationEngine["Deterministic Validation Engine"]
        SocketServer["Socket.IO Server (Org Rooms)"]
        Worker["BullMQ Background Workers"]
    end

    subgraph AIService["services/ai-service (Python + FastAPI)"]
        Classifier["Document Classifier"]
        OCR["Tesseract OCR + PDF Rasterizer"]
        GeminiProvider["Modular AI Provider (Gemini Primary)"]
        Extractor["Schema-Constrained Invoice Extractor"]
    end

    subgraph DataInfra["Private Data & Infrastructure"]
        Postgres[("PostgreSQL + pgvector")]
        Redis[("Redis (BullMQ + Rate Limits)")]
        MinIO[("MinIO Private Object Storage")]
    end

    User --> Nginx
    ExtApp --> Nginx
    Nginx --> Marketing
    Nginx --> Dashboard
    Nginx --> Router
    Dashboard <--> SocketClient
    SocketClient <--> SocketServer

    Router --> DomainModules
    DomainModules --> ValidationEngine
    DomainModules --> Postgres
    DomainModules --> MinIO
    DomainModules --> Redis

    Redis --> Worker
    Worker --> MinIO
    Worker --> AIService
    Worker --> ValidationEngine
    Worker --> Postgres
    Worker --> SocketServer
    Worker --> ExtApp

    Classifier --> GeminiProvider
    Extractor --> GeminiProvider
    Extractor --> OCR
```

---

## Component Boundaries & Ownership

| Layer | Owns | Does NOT Own |
| :--- | :--- | :--- |
| **`apps/web`** | Routing, forms (React Hook Form + Zod), server state caching (TanStack Query), UI rendering, file selection. | Secrets, direct MinIO/DB access, authorization decisions. |
| **`apps/api` (HTTP)** | Authentication, RBAC, org-scoping, file validation, metadata persistence, queueing, deterministic business rules, audit logging. | Long-running OCR/LLM inference inside HTTP request threads. |
| **`apps/api` (Worker)** | Job consumption, retries/backoff, calling AI service, storing extraction results, triggering webhooks, emitting Socket.IO updates. | Rendering UI or bypassing tenant checks. |
| **`services/ai-service`** | Document classification, PDF/image handling, Tesseract OCR, Gemini SDK calls, Pydantic output structuring, evaluation benchmarks. | User sessions, organization billing/RBAC, direct PostgreSQL business mutations. |
| **`packages/*`** | Shared TypeScript interfaces, Zod schemas, and reusable deterministic invoice calculation validators. | Runtime secrets or database connections. |
