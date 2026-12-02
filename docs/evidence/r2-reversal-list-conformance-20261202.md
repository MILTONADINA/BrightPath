# r2 finance.reversal.list conformance (BP-PAYMENT-REVERSAL-001), 2026-12-02

Scope: PROFILE-R2 owed item 13 (profile-r2-owed-before-signature-20261202.md section 13; profile-r2-delta-review-20261202.md section 2a and section 4). Read: `GET /api/v1/finance/reversals`, catalogue entry `finance.reversal.list` (release-catalogue.entries.ts:1603).

Base: dev 8a802896ea, branch feature/r2-reversal-list-conformance-20261202.

## What was added

- `backend/src/finance-collection/ledger/ledger-reversal-list.conformance.spec.ts`: 12 tests, all named `BP-PAYMENT-REVERSAL-001 finance.reversal.list (<clause>) ...`. They drive the real controller through a Nest app with the global `BrightPathValidationPipe`, the real four-guard chain, the real `FinanceCollectionCapabilityService` (grant store stubbed by its where-clause shape), the real service and the ledger query.
- Test doubles, stated plainly: the persistence client (in-memory `ledgerStore`, Postgres is not exercised), and the authentication boundary (`fakeSupabase`: no bearer = 401; the real JWT path is covered by `auth/supabase.guard.spec.ts`).
- No source file changed. No DTO, controller or service change, so openapi.json and the SDKs were not regenerated.
- The cursor MAC needs `ENCRYPTION_KEY`. The spec sets a labelled test root in `beforeAll` (same pattern as `g42-finance-list-semantics.spec.ts`) and restores the prior value.

## Clause results

(1) refusal before read: unauthenticated -> 401; teacher and no-grant principals -> 403, nothing read; denial log is exactly `denied capability=finance.adjustment.read` with no tenant, school or principal id; unsigned release (production admission) -> 404 `RELEASE.OPERATION.DISABLED` before any read.
(2) tenant isolation: another tenant's reversal carrying the caller's school id never appears.
(3) school scope: the query sends `{ tenant_id, kind: 'reversal', organization_id: { in: [SCHOOL] } }` exactly; a principal granted school A never sees school B rows in the same tenant; the school-B principal sees only school B.
(4) pagination: default page 50 (take 51), limit 100 honoured (take 101), limit 101 refused 400 with no read; service clamps a direct caller `limit: 500` to take 101; cursor walks rows once in order; a cursor is refused (400 PAGE.CURSOR.INVALID) for another school scope, another status filter, and a tampered MAC.
(5) projection: each row has exactly the 11 DTO fields; payer_ref, requested_by, intent_id and decision_digest never appear in the body.
(6) money: `amount` is the JSON string `"250.00"`; openapi.json declares `amount` type string; schema.prisma declares `amount Decimal @db.Decimal(15, 2)`.
(7) read only: no idempotency key needed (200 without one); `intent_id` on the GET is refused 400; no `$transaction`, no ledger create/updateMany, no audit row.

## Verification run (this session)

- `npx prisma generate`: prisma exit 0
- Focused suite, unmodified source: `NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns "ledger-reversal-list.conformance"` -> `Tests:       12 passed, 12 total`
- Existing ledger-reversal suites: `npx jest --runInBand --testPathPatterns "ledger-reversal"` -> `Tests:       36 passed, 36 total` (4 suites)
- `npx prettier --check` on the spec: `All matched files use Prettier code style!`
- `npx eslint --max-warnings=0` on the spec: exit 0
- `tsc -p tsconfig.build.json --noEmit`: exit 0
- `tsc -p tsconfig.json --noEmit` (includes specs): exit 2, 3 errors, none in the new spec. They are in files this change does not touch: `src/auth/adr007-preprincipal-503.spec-helper.ts`, `src/finance-adjustments/rows/referral-fixtures.ts`, `src/tenancy-lifecycle/tenancy-lifecycle-shape.spec-helper.ts`.

## Mutation proof (one source mutation per clause; restored with `git show HEAD:<path>`)

Each mutation was applied to the source, the focused suite was run, and the file was restored. Restore was verified by `git status` (only the new spec and this doc differ).

| Mutation | Source change | Clause test(s) that fail | Jest summary line |
|---|---|---|---|
| A | remove SupabaseGuard from list route guards | (1) unauth, plus cascade | Tests:       10 failed, 2 passed, 12 total |
| B | capability guard admits empty scope (`schools.length < 0`) | (1) wrong-capability | Tests:       1 failed, 11 passed, 12 total |
| C | remove applicability guard from list route | (1) unsigned release | Tests:       1 failed, 11 passed, 12 total |
| D | drop `tenant_id` predicate in listAdjustments | (2) tenant; (3) school A; (4) cursor | Tests:       3 failed, 9 passed, 12 total |
| E | drop `ledgerOrganizationWhere(scope)` in listAdjustments | (2); (3) both school tests; (4) cursor | Tests:       4 failed, 8 passed, 12 total |
| F | default limit 40 | (4) default/max/over | Tests:       1 failed, 11 passed, 12 total |
| G | service clamp to 1000 | (4) service clamp | Tests:       1 failed, 11 passed, 12 total |
| H | cursor binding without school ids | (4) cursor walk and integrity | Tests:       1 failed, 11 passed, 12 total |
| I | add `payer_ref` to response | (5) projection | Tests:       1 failed, 11 passed, 12 total |
| J | amount serialized as number | (6) money | Tests:       1 failed, 11 passed, 12 total |
| K | list wrapped in `$transaction` | (7) read only | Tests:       1 failed, 11 passed, 12 total |

Restored run: `Tests:       12 passed, 12 total`. Mutation log files: /Users/milto/.hermes/cache/scratch/r2-<A..K>.log.

## Findings (not defects in the code under test)

1. Production refuses this route. `BP-PAYMENT-REVERSAL-001` has global acceptance cell `BP_GLOBAL_AC_005` PENDING (finance-collection-applicability.register.ts, pilotAc005; activation register AC_005_ONLY). With the production admission the list answers 404 before any read. The functional proofs (clauses 2-7) run under a signed-staging-equivalent admission built with `buildFinanceReleaseAdmission`, which is test-only. Nothing here establishes production activation.
2. Projection wording. The entry says "reversal headers with their status and version". The DTO-declared wire body also carries kind, origin, obligation_id, settlement_id, amount, currency, correction_of and is_payment. The suite asserts the DTO-declared set (no payer field). Whether `amount` and `settlement_id` belong to "headers" is an owner reading of the entry text, not decided here.
3. Read audience. `finance_preparer` and `finance_approver` both hold `BP-FIN-VIEW-001` (first-school-role.catalogue.ts), so the list is not approver-only, although the entry purpose says "for the approver queue". This matches the delta review's "supporting read" classification.
4. Default page. The task text said "default and max 100". The code declares default 50 and max 100 (DTO `@Max(100)` and `default: 50`; `ledgerPageLimit`). The suite asserts 50 and 100.
5. Denial "audit". The repository records capability denials as a `finance.access.denied` log line (FR-001), not a database audit row. The suite tests that form.
6. Ordering and store. The in-memory store orders ids with `localeCompare`, not Postgres uuid order. Keyset cursor stability is proven against that store, not a Postgres or pglite run.
7. Not claimed: the canonical finance authorization battery receipt (MASTERPIECE_WORKFLOW) and any independent review. This is a focused suite, not canonical closure.

## Gates not run here

Repo-wide `pnpm run test` / `pnpm run lint` and the canonical backend verification runner were not run; the job limits runs to focused suites.
