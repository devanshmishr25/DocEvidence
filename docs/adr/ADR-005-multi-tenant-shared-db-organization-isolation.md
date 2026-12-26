# ADR-005: Multi-Tenant Shared PostgreSQL Database with Mandatory Organization Scoping

- **Status:** Accepted (Phase 0)
- **Date:** 2026-12-20

## Context
DocuMind AI supports multiple organizations where users can belong to more than one organization with different roles (`Owner`, `Admin`, `Member`, `Reviewer`).

## Decision
Use a **shared PostgreSQL database and shared schema** with mandatory `organizationId` foreign keys on all tenant-owned tables, enforced via middleware and repository-layer query scoping (and verified by cross-tenant integration tests).

## Alternatives Considered
1. **Database-per-Tenant:** High operational/migration overhead when hundreds of orgs sign up.
2. **Schema-per-Tenant:** Complicates Prisma migrations and connection pooling.

## Consequences & Trade-offs
- **Pros:** Simple migrations, efficient connection pooling, easy cross-org user switching.
- **Cons:** A missing `where: { organizationId }` clause in a repository could leak data—mitigated by mandatory repository signatures, code review rules, and automated cross-tenant integration tests.
