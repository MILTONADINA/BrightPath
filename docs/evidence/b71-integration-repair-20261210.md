# Batch 71 integration repair — local evidence and dispositions

Base: `02ae1b0c7f`. This is a test/fixture/census repair, not release admission.
The full backend suite and its global statement floor are NOT RUN here
(orchestrator); no coverage threshold, collection rule, production filename,
exclusion list, existing migration, unmapped baseline or lifecycle ledger is changed.

## Decisions taken and original failing-test dispositions

Test paths in the table are relative to `backend/src/`.

(a) means an expectation/census predates intended batch behavior. (b) means
repair the offending implementation/configuration rather than relaxing the
conformance test. All original test assertions remain, except the expressly
listed expectation replacements. No original test is skipped or deleted.

| Failing test | Case and authority | Before -> after |
| --- | --- | --- |
| `common/tenancy/G3.3.first-half-operations.spec.ts:653`, deciding-guard enumeration | (a), `24c3e4226c`, ADR-007 Amendment 4 OD-RUNTIME-4 and point 7, INV-AUTHZ-131 | 47 decided entries / nine missing rows -> 51 decided entries with nine additional real authority scenarios and the shifted finance boundary; existing 15 NOT_PROVEN entries unchanged |
| G3.3 `release.authority.admit_artifact` | (a), same commit/clause | missing row -> real BFF intake + SupabaseGuard + live release-owner session source; positive and caller-named sibling ADMIT, foreign-school grant 403, changed subject 401, next request after owner revocation 403 |
| G3.3 `release.authority.admit_profile` | (a), same commit/clause | missing row -> same real authority matrix on its own compiled route |
| G3.3 `release.authority.transition` | (a), same commit/clause | missing row -> same real authority matrix on its own compiled route |
| G3.3 `release.authority.recover` | (a), same commit/clause | missing row -> same real authority matrix on its own compiled route |
| G3.3 `release.authority.lookup` | (a), same commit/clause | missing row -> same real authority matrix on its own compiled route |
| G3.3 `platform.tenant.provision` | (a), same commit, Amendment 4 point 7; `20e6b8c83c`, `0c6906b9b4` | missing row -> BFF intake + SupabaseGuard + real TenantProvisioningStepUpGuard with a matching session/factor/bound lifecycle elevation; positive/sibling ADMIT, foreign-school grant 403, changed subject 401, next request after operator revocation 403 |
| G3.3 `auth.bff.web_session_elevate` | (a), `24c3e4226c`, Amendment 4 prerequisite bindings | missing row -> real BFF intake + SupabaseGuard; positive/sibling ADMIT, live tenant/subject mismatch 401, next request after session revocation 401 |
| G3.3 `auth.bff.web_session_mfa_challenge` | (a), same commit/clause | missing row -> same real session matrix on its own compiled route |
| G3.3 `auth.bff.web_session_mfa_verify` | (a), same commit/clause | missing row -> same real session matrix on its own compiled route |
| `common/separation-of-duty.census.spec.ts`, exactly-once classification | (a), `24c3e4226c`, entry duty-separation text / Amendment 4 | nine unclassified entries -> nine SINGLE_ACTOR entries; no new findings or exemptions; ingress accountability is not a distinct-principal signing rule |
| `common/security-content/fr-005-endpoint-conformance.spec.ts`, strict pipe coverage | (b), offending boot proof harness introduced by `74bff39f7e`; FR-005 / global validation contract | strict-pipe finding -> no finding, expectation unchanged; remove its raw ValidationPipe and use configureApp's one global strict pipe |
| `common/validation/api-dto-errors-fr-002.spec.ts`, no local pipe (R-3) | (b), same fixture configuration defect; FR-002 / BP-BLUEPRINT-0387-001 | one local-pipe finding -> none, `[]` expectation unchanged; shared harness fix at `release-authority/boot-baseline-sign-in.repo-contract.test.ts:114` |
| `academic-versions/BP-ACADEMIC-CALENDAR-001.admission.spec.ts:158`, sibling-school refusal | (a), `089f1a8b41`, INV-TENANCY-081 / ADR-006 opacity | ForbiddenException (403) -> NotFoundException (404); unrelated 403 assertions retained |
| `academic-versions/BP-ACADEMIC-COHORT-001.admission.spec.ts:176`, sibling-school refusal | (a), same commit/clause | ForbiddenException (403) -> NotFoundException (404); unrelated 403 assertions retained |
| `enrolment-create/BP-ENROLMENT-CREATE-001.existing-roster.http.spec.ts:546`, prerequisite sibling-school refusal | (a), same commit/clause | HTTP 403 -> 404; no-transaction/no-effect assertions retained |
| same parameterized test, membership sibling-school refusal | (a), same commit/clause | HTTP 403 -> 404; no-transaction/no-effect assertions retained |
| `release-authority/release-auth-p2-serve.e2e.spec.ts:585`, P5 absent | (a), `24c3e4226c`, Amendment 4 OD-RUNTIME-4 / INV-AUTHZ-131 | no `/release-authority/` catalogue entries -> exact five mapped entries; this fixture's narrow allowlist still excludes the route (404) and its unresolved authority still returns null |

The G3.3 matrix proves ingress authority, not signed widening or deployment
admission. The real release-control source and provisioning guard read the
predicate-aware grant/session/factor/elevation doubles on each request. The
provider validator and custody load are explicit doubles. School names on
platform/session operations cannot create business-data school authority.
Foreign platform-grant attackers retain otherwise valid session and elevation
fixtures, so their denial cannot be explained by an unrelated missing factor.

The validator census also scans the repo-contract proof's source; the offending
pipe was in that harness, not in a shipped controller. Using configureApp fixes
both conformance failures without changing either scanner or expected result.
The sign-in fixture now returns the complete typed LivePrincipal rather than a
two-field double, resolving both fixture type-check errors without casts.

## Gate [6]: six mapped entries, no unmapped-baseline change

`2788 -> 2782` non-catalogued compiled bindings and `113 -> 119` typed bindings:

- `release.authority.admit_artifact`: POST /api/v1/release-authority/manifests/admit-artifact
- `release.authority.admit_profile`: POST /api/v1/release-authority/manifests/admit-profile
- `release.authority.transition`: POST /api/v1/release-authority/manifests/transitions
- `release.authority.recover`: POST /api/v1/release-authority/manifests/recover
- `release.authority.lookup`: GET /api/v1/release-authority/intents/:intentId
- `platform.tenant.provision`: POST /api/v1/platform/tenants/provision

The BFF-disabled census artifact does not mount the three ceremony bindings;
G3.3 uses the existing full-surface graph to exercise them. Generic sync remains
five bindings, probes two. The gate command was exactly
`node --test --test-reporter=tap scripts/release-artifact-http-census.test.mjs`.
Its log contains `# G5.5 HTTP census: non-catalogued=2782 refused-404-disabled=2782`.
All five tests passed with exit code 0 after a real `npx nest build` (exit 0).

## New coverage tests and sensitivity

- `release-authority/boot-runtime-bootstrap.spec.ts`: backend-only signed unit
  inputs and transaction doubles exercise the real loader, pinned contracts,
  atomic baseline installer, replay, refusal/rollback and runtime byte measurement.
  No outside-backend generator or migration is required by the canonical mount.
  Its proof-shaped data is explicitly a unit fixture, not release evidence.
- `finance/finance-student-statement.ledger.spec.ts`: real statement snapshot
  logic, paged invoices/payments, per-currency ledger deltas, cancelled-invoice
  exclusion, over-allocation refusal and empty scope. Legacy paid columns remain
  unchanged. A scalar cross-currency sum is never accepted.
- Both are registered in the existing local gate alongside the census. New
  doubles live in `*.spec-helper.ts`, the repository's existing support convention.

Actual mutation runs, each with `--runTestsByPath` and `--maxWorkers=2`:

1. Remove the protected contract digest refusal: bootstrap spec exit 1,
   `Received function did not throw` at the expected digest-mismatch assertion.
2. Replace ledger delta with zero: finance spec exit 1; KES paid/outstanding
   becomes 10.00/140.00 instead of 125.00/25.00.
3. Remove the release-owner/operator read: G3.3 exit 1; foreign-school grants
   and revoked owners incorrectly ADMIT on all five authority operations.

All mutations were restored byte-for-byte. The restored focused run reported
`Test Suites: 10 passed, 10 total` and `Tests:       211 passed, 211 total`
(exit 0). Each original failing suite was also run separately by path, exit 0.
The changed repo-contract sign-in proof was run with its canonical config,
exit 0. No full backend/portal/Flutter suite or Docker run was attempted.

## Self-check, scope and remaining proof boundary

The self-check ran against the task base `02ae1b0c7f`, including added forbidden
suppression scan, changed-file ESLint, mount scope, test registration, mutation
sensitivity, source diff review, exact expectation replacements and sibling
call-path sweep. The validation override sweep found the single new raw pipe
in the boot proof; it now shares configureApp. Academic and enrolment siblings
retain legitimate missing-grant/foreign-tenant 403 cases while only named-school
existence assertions become opaque 404s. No production service/controller/DTO
changed, so no service/controller size or schema regeneration is introduced.

The ledger pin intersection check returned `LEDGER_PIN_INTERSECTIONS []` for
changed paths; `scripts/masterpiece/state.json` is untouched. Reachability is
regenerated after registering new files. Ratchet maintenance, gate floors,
R122 wiring, traceability, tenancy, behavioural proofs, release catalogue,
ledger integrity, OpenAPI compatibility/response schemas/freshness and the
full backend tsconfig type-check are required local checks, not a claim of
canonical full-suite coverage or release readiness.

A focused coverage run intentionally keeps all global thresholds enforced, so
its overall exit is 1: unrelated product modules were not tested. It is a
measurement diagnostic only, never a passing full-suite coverage receipt.
The final diagnostic measured these production statements with the new specs:
`boot-baseline-install.helper.ts` 42/42, `boot-runtime-inputs.helper.ts` 62/65,
`runtime-build-measurement.helper.ts` 19/19 and
`finance-student-statement.helper.ts` 94/97. These are covered/total counts,
not an estimate of the combined full-suite percentage.
The orchestrator must run the full canonical suite to establish the 99%
statement floor on this combined branch.
