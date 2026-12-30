# What an enforcing release gate answers on the routes warn-only staging served (2026-11-27)

Input: `w-staging-rerecord-1126/docs/evidence/staging-journeys-20261126-rerecord.md`, "Failing tests".
Local staging runs the backend with `NODE_ENV=development`, so the release gate there is report-only.

Proof: `backend/src/common/guards/release-enforce-answers.e2e.spec.ts` (HTTP through supertest). It uses the real
controllers and their guard declarations, the real `ReleaseAdmissionGuard` and then the feature-39
`ReleaseOperationGuard` as global guards in AppModule order (the spec checks this order against `app.module.ts`). It also uses the real
`ReleaseAuthorityGate` over the production `uninstalledBootSource`, the closed catalogue `RELEASE_CATALOGUE_ENTRIES`,
`PayrollCapabilityGuard` with the production `DenyAllPayrollGrantSource`, `HttpExceptionFilter` and the `api/v1`
prefix. Stand-ins: authentication (in place of SupabaseGuard), the role check (RolesGuard, ParentChildGuard), the domain services and Prisma.
None of the four bindings has a catalogue entry. FIRST_SCHOOL_PORTAL_V1 names no payroll or report-card operation.

## Spec text

- feature-29 O-53-4 (DECIDED): "A compiled-but-unadmitted operation answers a byte-identical `404` with the registered
  code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release
  authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true),
  replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. [...] The blanket 503 stays the containment from Stage A
  until per-operation admission ships (LB-35)."
- feature-29 API preamble: "An operation the active profile does not admit answers the single registered
  disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from
  `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED` [...] decided O-53-4)".

## Answers in a release-restricted runtime (NODE_ENV=production, production boot source, nothing installed)

The answer is the same for all four routes and for all three callers (signed-in administrator, signed-in caller with no role,
not signed in). `ReleaseAdmissionGuard` gives it first. No authentication, capability or role guard runs, and the handler
does not run.

| Route | Status | `error.code` | Guard order reached |
|---|---|---|---|
| GET /payroll/runs | 503 | RELEASE_AUTHORITY_UNAVAILABLE | ReleaseAdmissionGuard only |
| GET /payroll/runs/:runId | 503 | RELEASE_AUTHORITY_UNAVAILABLE | ReleaseAdmissionGuard only |
| GET /payroll/payslips | 503 | RELEASE_AUTHORITY_UNAVAILABLE | ReleaseAdmissionGuard only |
| GET /report-cards/student/:studentId | 503 | RELEASE_AUTHORITY_UNAVAILABLE | ReleaseAdmissionGuard only |

The exact `error` member is `{"code":"RELEASE_AUTHORITY_UNAVAILABLE","message":"This BrightPath release is not authorized to
serve product traffic.","message_key":"error.release.authority_unavailable",...,"retryable":true,...}`. It is the same
string for every route and caller. `meta` only echoes the caller's own path, method and a timestamp.

## The feature-39 layer that gives the target response (ADR-007 ingress stage stubbed to defer)

When the ADR-007 ingress stage lets a request through (simulated by stubbing `ReleaseAuthorityGate.admitRestricted` to resolve `true`),
the next guard, `ReleaseOperationGuard`, refuses each of the four uncompiled bindings with `404
RELEASE.OPERATION.DISABLED`. It answers for all three callers, before authentication and before
`PayrollCapabilityGuard`. The exact `error` member is the same string for every route and caller
(`"retryable":false`, `"client_transition":"not_available_for_school"`). The 404 answers the not-signed-in caller as
well, so it reveals nothing about whether the operation exists.

## Report-only (NODE_ENV=development) reproduces staging

- Payroll routes: both release guards pass. Then `PayrollCapabilityGuard` answers `403 payroll.capability_required` for
  the administrator and for the caller with no role. The release gate only logged a warning.
- Report card: both release guards pass, because UNLISTED_BINDING is only logged. For the administrator the request
  reaches the handler's `students` lookup, which is a domain read. Staging's seeded learner then received the 200 PDF. A caller with no role gets 403 from the
  role guard.
- Not signed in: authentication answers 401 on all four routes.

## Verdict per route

| Route | Verdict | Why |
|---|---|---|
| GET /payroll/runs | Artifact of report-only mode | Enforcing runtime refuses before the capability guard |
| GET /payroll/runs/:runId | Artifact of report-only mode | Same |
| GET /payroll/payslips | Artifact of report-only mode | Same |
| GET /report-cards/student/:studentId | Artifact of report-only mode | Enforcing runtime refuses the UNLISTED binding before any domain read |

No product fix was made. The 403 and the 200 do not occur in an enforcing runtime.

The status/code in an enforcing runtime today is the Stage A containment, `503 RELEASE_AUTHORITY_UNAVAILABLE`. This is the "today" form that feature
29 names. It is not the O-53-4 target, `404 RELEASE.OPERATION.DISABLED`. The 503 comes from
`releaseAuthorityUnavailable()` (`backend/src/common/guards/release-admission.guard.ts`) and from
`ReleaseAuthorityGate.deny` (`backend/src/release-authority/release-authority-gate.service.ts`). Reaching the target
needs two changes, and both are release-authority code that this task may not touch:

1. LB-35 per-operation admission, so that an uncatalogued or unadmitted operation is refused as `404
   RELEASE.OPERATION.DISABLED` instead of the gate's `NOT_CATALOGUED` 503.
2. Re-coding the containment 503 to the registered `RELEASE.AUTHORITY.UNAVAILABLE`.

## Mutation proofs (each restored afterwards)

| Route | Mutation | Result |
|---|---|---|
| GET /payroll/runs | `ReleaseAdmissionGuard` returns true for handler `list` in a restricted runtime | 3 tests fail (404 from the next layer instead of the 503) |
| GET /payroll/runs/:runId | `ReleaseOperationGuard` deny-only branch serves handler `get` | 3 tests fail (403 payroll.capability_required / 401) |
| GET /payroll/payslips | Disabled response code for `listMine` changed to AUTH.ROLE.INSUFFICIENT | 3 tests fail (403 AUTH.ROLE.INSUFFICIENT) |
| GET /report-cards/student/:studentId | `ReleaseOperationGuard` serves `ReportCardsController` (unlisted binding admitted) | 3 tests fail (404 Student not found from the domain read / 403 / 401) |
