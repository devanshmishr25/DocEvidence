# ADR-002: Asynchronous Job Pipeline with BullMQ, Redis, and Socket.IO

- **Status:** Accepted (Phase 0)
- **Date:** 2026-12-20

## Context
OCR and multimodal LLM extraction take several seconds (and occasionally fail transiently due to network or provider rate limits). Running AI extraction synchronously inside `POST /api/v1/documents` causes HTTP timeouts, poor UX, and lost work on transient failures.

## Decision
Persist uploaded files and DB metadata first, return `202 Accepted`, enqueue processing jobs in **Redis + BullMQ**, execute AI calls in a **BullMQ worker**, and push real-time status transitions over **Socket.IO** scoped to organization rooms.

## Alternatives Considered
1. **Synchronous HTTP Processing:** Unacceptable latency and timeout risk.
2. **Database Polling Table:** Simpler infrastructure, but lacks BullMQ's native backoff retries, stalled-job recovery, concurrency limits, and dead-letter inspection.

## Consequences & Trade-offs
- **Pros:** Responsive upload API, resilient exponential backoff retries, concurrency throttling for Gemini rate limits, live UI status updates.
- **Cons:** Adds Redis as a required runtime dependency and requires idempotency handling so job retries do not create duplicate records.
