# Security Checklist

> Security measures implemented in BrightPath backend

---

## Authentication ✅

| Measure | Status | Implementation |
|---------|--------|----------------|
| JWT Auth | ✅ | SupabaseGuard via Passport JWT strategy |
| Token Validation | ✅ | Supabase verifies JWT signature |
| Public Routes | ✅ | @Public() decorator for opt-out |
| Session Management | ✅ | Supabase handles token refresh |

---

## Authorization (RBAC) ✅

> **SUPERSEDED (preflight G1.5, 2026-11-26):** the rows below describe role labels and `RolesGuard` as the
> authorization model. Role labels, rank and wildcards never create authority;
> authority is an exact capability plus tenant, school and resource predicates
> derived server-side. Canonical: `docs/architecture/RBAC.md:56–57`,
> `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` INV-AUTHZ-001 and
> INV-AUTHZ-016, `docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md`,
> root `AGENTS.md` rules 8–9. The ✅ marks are not current evidence.

| Measure | Status | Implementation |
|---------|--------|----------------|
| Role-Based Access | ✅ | RolesGuard + @Roles() decorator |
| Role Normalization | ✅ | Legacy role aliases mapped to canonical |
| Tenant Isolation | ✅ | RolesGuard enforces tenant scope |
| Permission Denial | ✅ | ForbiddenException with clear message |

---

## Multi-Tenancy ✅

| Measure | Status | Implementation |
|---------|--------|----------------|
| Tenant Scoping | ✅ | All queries filter by tenant_id |
| Tenant in Guards | ✅ | RolesGuard attaches req.tenantId |
| Cross-Tenant Prevention | ✅ | Services verify user's tenant |
| Tenant from Request | ✅ | Header > Query > Body priority |

---

## Input Validation ✅

| Measure | Status | Implementation |
|---------|--------|----------------|
| Global ValidationPipe | ✅ | whitelist + forbidNonWhitelisted |
| DTO Validation | ⚠️ | class-validator, but some use `any` |
| Transform | ✅ | Auto-transform to DTO types |
| Payload Limits | ✅ | 10MB limit in main.ts |

---

## Data Protection

| Measure | Status | Implementation |
|---------|--------|----------------|
| Soft Delete | ✅ | deleted_at timestamp, not hard delete |
| Audit Logging | ⚠️ | Partial - needs verification |
| Sensitive Data | ⏳ | Review password/secret handling |
| PII Protection | ⏳ | Review data access patterns |

---

## Configuration

| Measure | Status | Implementation |
|---------|--------|----------------|
| Env Variables | ✅ | ConfigModule.forRoot() |
| Secrets in ENV | ✅ | Not hardcoded |
| .env.example | ✅ | Template provided |
| Production Config | ⏳ | Verify production settings |

---

## API Security

| Measure | Status | Implementation |
|---------|--------|----------------|
| CORS | ✅ | Configured in main.ts |
| Rate Limiting | ⏳ | Not implemented |
| Request Logging | ⚠️ | Basic NestJS logging |
| Error Sanitization | ⏳ | Verify no stack traces in prod |

---

## Pending Security Work

1. Add rate limiting for auth endpoints
2. Verify no sensitive data in error responses
3. Complete audit logging for security events
4. Review and fix `any` types in DTOs
