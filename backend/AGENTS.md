# Backend Guidelines

## API and data boundaries

- Every NestJS endpoint must have a validated DTO (`class-validator`) and Swagger/OpenAPI documentation. NestJS owns business logic and does not consume its generated client projection.
- Regenerate `backend/openapi.json` with `pnpm --filter backend swagger:export` when controllers or DTOs change; the `openapi-freshness` CI gate checks it. Generated clients use pinned generation scripts and freshness/conformance checks.
- Paginate list endpoints, at most 100 items per page. Rate-limit public/auth endpoints and use Helmet.js for HTTP security headers.
- Applicable effectful mutations implement their declared durable idempotency/effect contract.
- Prisma uses `service_role`, bypassing RLS: predicate every applicable tenant, school and resource scope explicitly. Global/public/provisioning/control-plane operations need their closed catalogue class, independent authorization review and server-derived scope.
- Log authorization denials without exposing protected identifiers or payloads.

Use the relevant clauses of `docs/architecture/specs/API_DESIGN_SPEC.md`,
`docs/architecture/specs/SECURITY_SPEC.md` and
`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` for API/security changes;
`docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md` owns school scope.
Paths in this guide are repository-root-relative.

## Data semantics

- Prisma `@db.Decimal` values serialize as JSON strings. For date/money changes, check the actual model's column in `backend/prisma/schema.prisma`: `@db.Date` and `@db.Timestamptz` have different semantics.
- Student soft-delete cascades only to active memberships (enrolments, beds, transport; see `student-soft-delete.helper.ts`). Retain financial and academic history, including withdrawn students in historical reports/exports.
- Database changes belong in `supabase/migrations/`, not ad-hoc schema edits.

## Source organization

Service files are capped at 200 lines and controllers at 150; specs are exempt.
Extract cohesive `-helper.ts`/`-guard.ts` units when needed. The hook and CI guard
define exact file classification and exclusions.

## Development and verification

From the repository root:

```bash
pnpm --filter backend start:dev
pnpm --filter backend test             # Jest unit tests
pnpm --filter backend swagger:export   # Build and export OpenAPI
```

For authoritative backend verification, use the backend section of
`docs/audit/VERIFICATION.md`. Check `docker info` before the canonical run: a
dead daemon previously produced a false green with an empty log. On macOS,
`open -a Docker` starts it. The required runner is
`node scripts/canonical-backend-verification.mjs run`; immediately before
reporting, validate the receipt with
`node scripts/canonical-backend-verification.mjs check`.

That runner masks `backend/.env`, admits no application environment and owns
the backend-only mount and named volumes. PASS binds to exact HEAD,
staged/unstaged tracked state and non-ignored untracked backend inputs.
Coverage gates are 99/99/99/81 (lines/statements/functions/branches).
Jest uses transpile-only ts-jest, so unit-test success does not prove type
checking or a deployable build. Reuse receipts only under the battery's current
source/evidence rules; ordinary unit-test results are diagnostic, not canonical
closure evidence.
