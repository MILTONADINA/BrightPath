# Architecture Decisions

> Key decisions made during backend development

---

## ADR-001: NestJS as Backend Framework

**Context:** Need a TypeScript-first, scalable backend framework.

**Decision:** Use NestJS with modular architecture.

**Rationale:**
- Native TypeScript support
- Dependency injection for testability
- Decorators for clean controller definitions
- Built-in validation pipes
- Module system for domain separation

---

## ADR-002: Prisma as ORM

**Context:** Need type-safe database access with migration support.

**Decision:** Use Prisma with PostgreSQL.

**Rationale:**
- Full TypeScript types generated from schema
- Declarative schema with migrations
- Transaction support
- Relation handling via `include`

---

## ADR-003: Supabase for Auth

**Context:** Need turnkey authentication with JWT support.

**Decision:** Use Supabase Auth with Passport JWT strategy.

**Rationale:**
- Handles user signup/signin/password reset
- JWT tokens verified by Supabase
- Backend only validates tokens, doesn't manage sessions
- Supports social auth if needed

---

## ADR-004: Tenant Isolation Strategy

**Context:** Multi-tenant SaaS requires strict data isolation.

**Decision:** Row-level tenant isolation with guard enforcement.

**Rationale:**
- All tables have `tenant_id` column
- RolesGuard extracts and validates tenant context
- Services ALWAYS filter by tenant_id
- No shared tables without explicit tenant scoping

---

## ADR-005: BullMQ for Background Jobs

**Context:** Need async processing for emails, reports, imports.

**Decision:** Use BullMQ with Redis.

**Rationale:**
- Reliable job persistence
- Retry capability with backoff
- Job progress tracking
- Rate limiting for external APIs

---

## ADR-006: REST + GraphQL Hybrid

**Context:** Frontend needs both patterns.

**Decision:** REST for most operations, GraphQL for complex queries.

**Rationale:**
- REST is simpler for CRUD operations
- GraphQL useful for fetching nested relations
- Both can coexist in NestJS
