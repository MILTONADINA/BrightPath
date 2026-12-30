# G2.5 part 4c boundary proofs, 2026-11-30

Verdict: PARTIAL. PROPOSED: awaiting CTO review.

Scope: nine public or pre-auth routes assigned to this slice. Proof file:
`backend/src/auth/public-surface-part4c.G25.spec.ts`. Enumeration entries
updated with `proof` links in `backend/src/auth/public-surface-enumeration.json`
(nine entries only). No product code changed.

Method: each test boots the real controller and real service over the recording
Prisma port (`public-surface-recording.G25.spec-helper.ts`) and sends HTTP through
the route's own guards with supertest. Credentials tried: anonymous, wrong, expired
and foreign. Machine routes use the service-role bearer, which is a static equality
check, so "expired" is modelled as a rotated-out value and "foreign" as another
project's value. Public bearer routes use HS256 tokens signed with a synthetic
test secret (`AUTH_JWKS_VALIDATION=dual`), so no network JWKS fetch occurs.

## Route results

Result line for every row (verbatim, `npx jest --runInBand --testPathPatterns
'public-surface-part4c'`, JSON run): `Tests:       9 passed, 9 total`

| Route | Test title (abridged; full title in the enumeration `proof`) | Result | Writes asserted |
|---|---|---|---|
| POST /api/v1/internal/files/:id/scan-result | anonymous, wrong, expired, foreign bearers refused 401 before any read or write, identical for known and unknown ids | passed | none. Valid bearer control: 404 RELEASE.OPERATION.DISABLED, zero calls |
| POST /api/v1/internal/mobile-money/settle | same credential set; refused before the settlement service | passed | none. Valid bearer control reaches the Prisma port |
| POST /api/v1/internal/stripe/reserve-subscription | same credential set | passed | none. Valid bearer control reaches the port |
| POST /api/v1/internal/stripe/reconcile-subscription | same credential set | passed | none. Valid bearer control reaches the port |
| POST /api/v1/internal/stripe/apply-financial-effect | same credential set | passed | none. Valid bearer control reaches the port |
| POST /api/v1/payments/providers/:operationId/callbacks | anonymous, wrong, expired, foreign callbacks get the same 200 acknowledgement; only a known admitted operation writes its rejection audit row | passed | known operation, each rejected case: exactly `audit_logs.create` with tenant_id, school_id from the admission, action `payment.evidence.rejected`, status `denied`, reason class (`malformed`, `signature_invalid`, `timestamp_out_of_window`). Unknown operation: zero writes. Accepted control: one `$transaction` |
| GET /api/v1/recruitment/public/requisitions | anonymous and credential-bearing requests get the same 404 RELEASE.OPERATION.DISABLED before any handler or read | passed | none |
| GET /api/v1/settings/countries | anonymous reads the list; wrong, expired, foreign bearers refused 401 with no preset read | passed | none |
| GET /api/v1/settings/countries/:id | anonymous reads one preset; bearers refused 401 identically for known and unknown codes | passed | none |

Lint and format: `npx eslint src/auth/public-surface-part4c.G25.spec.ts` exit 0;
`npx prettier --check` reports "All matched files use Prettier code style!".
Typecheck: `npx tsc --noEmit -p tsconfig.json` exits 1 on errors in three other
files (`src/auth/adr007-preprincipal-503.spec-helper.ts`,
`src/finance-adjustments/rows/referral-fixtures.ts`,
`src/tenancy-lifecycle/tenancy-lifecycle-shape.spec-helper.ts`). The count of
lines naming `public-surface-part4c` is 0. The baseline tsc run was not repeated
on an unmodified tree.

## Findings

No FINDING was raised. None of the nine routes leaks existence to an anonymous or
wrongly credentialed caller, and none writes an unspecified row.

## Observations for CTO review

1. Scan-result is disabled by the release profile: `FILE_OPERATIONS_ENABLED = false`
   (`backend/src/files/lifecycle/file-lifecycle-policy.ts:16`). A valid machine
   bearer gets 404 RELEASE.OPERATION.DISABLED from the service's first statement.
   The refusal proof still holds; the route is currently unreachable.

2. Provider callback rejection audit. The single write is the one permitted by
   CTO ruling G25-MACHINE-001 and by feature-19 `Audit events` line 387
   (`payment.evidence.accepted|rejected`, reason class only). The write happens
   only for an admitted operation id. In the production configuration,
   `PROVIDER_OPERATION_ADMISSIONS` is an empty array
   (`backend/src/finance-collection/provider/provider-admission.register.ts:61`),
   so every callback is silently acknowledged and nothing is written. This spec
   injects the sandbox fixture register that the FR-023 spec uses, to exercise the
   admitted path.
   Open question: each unauthenticated callback to an admitted operation writes one
   audit row. The only bound is the `@Throttle({ medium: 60 / 10 s })` on the
   handler. This proof asserts that throttle metadata but does not exercise it
   through the global throttler. SECURITY_SPEC section 1.2 names intentional storage
   exhaustion as a threat, so the CTO should confirm the bound is sufficient.

3. Country preset by code. An unknown code returns 200 with an empty body, and a
   known code returns the preset with 200. Presets are global reference data
   (`country_presets` has no tenant column), and the list route already returns all
   presets anonymously, so no protected existence is disclosed. This is recorded as
   a design observation, not a finding.

4. Rate limits on public GET routes. Neither `GET /settings/countries*` nor
   `GET /recruitment/public/requisitions` carries route-level throttle metadata.
   backend/AGENTS.md asks for rate limits on public endpoints. Global throttler
   coverage of these routes is not exercised by this spec. Open question.

5. Not done: a mutation proof (guard removed, expected failing run). The
   ServiceRoleBearerGuard and FinanceCollectionOperationContractGuard paths are
   exercised only in their passing configuration here.
