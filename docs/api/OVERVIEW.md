# API Overview

> **Release state:** ADR-007 is Proposed and no production profile is approved.
> Every hosted Supabase Edge entrypoint is source-contained at `503`; deployment
> remains `FIXED_NOT_LIVE` under `docs/OWNER_ACTIONS.md`. Names and target flows
> below describe source capabilities, not active operations.

## API Architecture

BrightPath uses the versioned NestJS API as the sole client control and
business-record boundary. Supabase is server-side identity, PostgreSQL, Storage,
and Edge infrastructure; it is not a client business API.

| Type | Use Case |
|------|----------|
| NestJS REST + generated clients | Validated, authorized, tenant-scoped business reads and effects |
| Durable NestJS event feed + REST catch-up | Realtime hints that remain recoverable and reauthorized |
| Backend-issued Storage capability | Exact short-lived byte transfer only; NestJS reserves and confirms |
| Server-side provider integrations | Payments, identity, messaging, reports, and webhook processing |

---

## Authentication and Authorization

Portal/PWA and Flutter use different credential intake boundaries but converge
on one server-validated principal:

- Portal/PWA uses the same-origin ADR-005 BFF. Browser JavaScript receives no
  provider token; the opaque HttpOnly cookie and session-bound CSRF contract
  protect requests.
- Flutter/authorized non-browser clients may use Supabase Auth for identity
  lifecycle and send a short-lived Bearer token only to NestJS.
- NestJS rejects cookie-plus-Bearer ambiguity and revalidates current user,
  session, tenant, organization, role, subscription, MFA, and revocation state.

The current portal-persisted Supabase browser session is a migration
non-conformance and release blocker, not an approved alternative.

---

## Request Format

### Generated Client Example

```typescript
import { api } from '@brightpath/shared/api';

const response = await api.get('/students', {
  params: { limit: 25, after: cursor, status: 'active' },
});
```

Filtering, pagination, sorting, DTO validation, and authorization are defined by
the committed OpenAPI contract. Client code must not express them as PostgREST
chains, database RPC, Edge Function invocation, or direct Realtime subscription.

---

## Response Format

### Success

```json
{
  "success": true,
  "data": [...],
  "meta": { "has_more": false, "next_cursor": null }
}
```

### Error

```json
{
  "success": false,
  "error": {
    "code": "STUDENT.NOT_FOUND",
    "message": "Student was not found.",
    "status": 404
  }
}
```

---

## Common Error Codes

Clients consume the stable domain error taxonomy published through OpenAPI;
raw PostgreSQL/PostgREST/provider errors must not cross the NestJS boundary.
See [Security Specification](../architecture/specs/SECURITY_SPEC.md#4-error-code-taxonomy).

---

## Rate Limiting

| Endpoint | Limit |
|----------|-------|
| Authentication | 5 req / 15 min per IP |
| Standard queries | 100 req / min per user |
| Hosted Edge Functions | unavailable (`503`) while no profile is approved |

---

## Edge Functions

Edge Functions are candidate server-side provider adapters, not an alternate
client API and not presently approved operations. Browser and Flutter business
flows target the corresponding NestJS route; every hosted Edge request remains
denied until the future ADR-007 envelope and an owner-approved profile admit the
exact operation. See [WEBHOOKS.md](WEBHOOKS.md) for the future provider-facing
contract. Function names in prose or source are not a release catalogue or
allowlist; an identity absent from the current 67-entrypoint source inventory is
an orphan candidate to disable/delete, never implied authority.
