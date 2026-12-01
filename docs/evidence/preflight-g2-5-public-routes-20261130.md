# G2.5 public-route evidence, 2026-11-30

Verdict: PARTIAL. PROPOSED: awaiting CTO review.

## Part 3 worker: retained write finding and enforced proof debt

This addition is diagnostic, not G2.5 closure. Product code is unchanged.
The enumeration now carries route-to-test proof links and a reasoned
`no_effect_by_construction` list for configuration, literal reference data,
and basic liveness only. The census preserves the exact conservative selection,
checks proof-file existence without reading spec source, and FAILS when a public
operation has neither a proof nor a construction exemption. A proof link names
an executable case, not an assertion that all adversarial vectors or enabled
deployment configurations are covered. The linked video proof deliberately fails.

### FINDING G25-MACHINE-001: strict no-row criterion conflicts with rejection audit

The real `LmsVideoWebhookController` → `LmsVideoWebhookService` → `AuditService`
boundary writes `audit_logs.create` for a known enabled provider account on
anonymous, wrong-key, stale correctly signed, and foreign-key callbacks.
The recorded row includes `tenant_id: tenant-a`, `school_id: school-a`,
`resource_type: LmsVideoCallback`, `action: CREATE` and `status: success`;
its changes correctly say `outcome: rejected`. Unknown accounts do not write.
Both cases answer the same 401 body, and the equality assertion passes before
the zero-writes assertion fails. No attendance, participation, settlement or
other ordinary business write was recorded in these rejection scenarios.

Source boundary: `backend/src/integrations/lms-video-webhook.service.ts:158-173`
calls the tenant rejection audit;
`backend/src/audit/integrity/audit-dual-write.helper.ts:46-49` persists it.
The retained failing assertion is
`backend/src/auth/public-surface-machine-remaining.G25.spec.ts:74`.
This is a strict requested-criterion finding, NOT evidence of unauthorized
settlement, identifier disclosure in the response, or a live exploit. Root
AGENTS.md also requires authorization-denial logging. CTO must resolve whether
the intended gate excludes independently scoped security audit effects or
requires another implementation; the worker has not removed auditing or
weakened the assertion. No product security fix is proposed here.

### Group disposition

| Route group | New executable proof | Result and limits |
| --- | --- | --- |
| Other identity ceremonies | `public-surface-identity-remaining.G25.spec.ts` | OAuth start/callback unconditionally refuse; production pre-tenant verification generation denies equally without database access. Native revocation, passkeys, recovery and live BFF ceremony boundaries remain OPEN; no disabled-runtime proxy is substituted for them. |
| Token-bound acceptances | `public-surface-acceptance-remaining.G25.spec.ts`, `public-surface-signup-remaining.G25.spec.ts`, `public-surface-certificate-remaining.G25.spec.ts` | Expired/nonmatching invitation and signup capabilities record no writes; legacy lookup/acceptance has no service dependency; certificate misses are scoped and read-only; throttle metadata asserted. Existing token-bound suite retains valid-capability coverage. A live foreign bearer capability authorizes its own resource, not an unconditional rejection; no arbitrary cross-account prohibition is invented. Full vector/reachability review remains OPEN. |
| Machine callbacks/webhooks | `public-surface-machine-remaining.G25.spec.ts` | Four retained failures for G25-MACHINE-001; known/unknown response equality and all video throttle tiers pass before the write assertion. Other callback routes remain OPEN, not covered by this video test. |
| Health/meta and unresolved-auth candidates | `public-surface-meta-remaining.G25.spec.ts`, extended census | Configuration-only version execution, dependency-free locale/country lists and no-access basic liveness pass. Detailed readiness is not exempted. Remaining conservative unresolved-auth, edge, scheduler and control-plane entries remain unapproved. Public routes without proof fail the census rather than being silently exempted. |

Command receipts from this part (backend working directory):

- `NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'G25'`:
  `Test Suites: 2 failed, 11 passed, 13 total`;
  `Tests:       5 failed, 100 passed, 105 total`.
  Four failures are the recorded video audit write; one is public proof debt.
- `node -e` enumeration census (filters `public_marker && !proof` outside
  construction exemptions): `G25_PUBLIC_PROOF_GAPS=27`,
  `G25_ENUMERATION_CANDIDATES=279`, `G25_PROOF_LINKS=13`,
  `G25_CONSTRUCTION_EXEMPTIONS=4`. The failing Jest census lists every missing
  public route. Non-public conservative candidates are not thereby approved.
- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc --noEmit -p tsconfig.json`
  filtered for this task's filenames: `G25_TSC_DIAGNOSTICS=0`.
  The unfiltered run returns `G25_FULL_TSC_EXIT=1`; errors name
  `src/auth/adr007-preprincipal-503.spec-helper.ts(257,37)`,
  `src/finance-adjustments/rows/referral-fixtures.ts(266,7)` and
  `src/tenancy-lifecycle/tenancy-lifecycle-shape.spec-helper.ts(25,14)`.
  Those files are not changed here. This is not a passing full typecheck.
- Explicit changed-file ESLint command: `G25_ESLINT_EXIT=0`.
- Explicit changed-backend-file Prettier check:
  `All matched files use Prettier code style!`.

No canonical gate runner, mutation run, Docker, staging, provider, deployment or
CTO-review receipt is claimed for this part. The four requested groups are NOT
closed; missing tests and the strict audit-effect question remain visible. This
section supersedes earlier prose saying that the census does not enforce proof
completeness. Earlier receipts below remain historical.

## Follow-up worker receipt: retained non-enumeration finding

FINDING G25-VERIFY-001 (SEC-ERR-AC-002): the real
`AuthVerificationController` plus `AuthVerificationService`, with a recording
Prisma fixture containing a real challenge digest, returns `attempts_remaining`
for a matching email/challenge pair with a wrong code, but omits that field for
an unknown email with the same challenge and wrong code. This distinguishes
challenge/email membership without knowing the OTP. It is a pre-tenant
authentication-resource response-shape oracle; this test does not establish a
tenant-row leak, timing oracle, or live exploit. Both calls record zero writes.
The failing assertion is retained rather than weakening it or changing the
route, following the instruction to stop a leaking route and report it.

The machine-readable enumeration is now
`backend/src/auth/public-surface-enumeration.json`, preserving all 279
conservative candidates and their review obligations. The generated-inventory
census checks exact selection and every public marker without scanning source
text. It proves enumeration membership, not proof completeness: the census does
not yet enforce a route-to-behavioral-proof mapping. The remaining route proofs
below are still open; G2.5 is not finished.

| Route                                      | Proof file:line                                             | Result / scope                                                                                            |
| ------------------------------------------ | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `GET /auth/resolve-username/:username`     | `backend/src/auth/public-surface-refusals.G25.spec.ts:74`   | Existing identical disabled refusal; metadata throttle assertion added at line 16                         |
| `POST /auth/username/lookup-email`         | `backend/src/auth/public-surface-refusals.G25.spec.ts:74`   | Existing identical disabled refusal; metadata throttle assertion added at line 16                         |
| `POST /auth/verification/generate`         | `backend/src/auth/public-surface-identity-remaining.G25.spec.ts` | Production pre-tenant admission refusal records no database access; test/development delivery is not claimed |
| `POST /auth/verification/resend`           | `backend/src/auth/public-surface-challenges.G25.spec.ts:83` | Missing, wrong, foreign and unknown challenge refusals; expired challenge at line 141; no recorded writes |
| `POST /auth/verification/verify`           | `backend/src/auth/public-surface-challenges.G25.spec.ts:83` | Six refusal/effect scenarios pass; membership equality assertion passes after the G25-VERIFY-001 fix       |
| Other identity ceremonies                  | `public-surface-identity-remaining.G25.spec.ts` | PARTIAL; OAuth and production verification generation added; see Part 3 group disposition |
| Token-bound acceptances                    | `public-surface-acceptance-remaining.G25.spec.ts`, signup and certificate remaining specs | PARTIAL; additional refusal and throttle proofs; full vector review remains OPEN |
| Machine callbacks/webhooks                 | `public-surface-machine-remaining.G25.spec.ts` | FINDING G25-MACHINE-001 retained; audit creates a tenant row on rejected known-account callbacks |
| Health/meta and unresolved-auth candidates | `public-surface-meta-remaining.G25.spec.ts`, extended census | PARTIAL; four reasoned construction exemptions; missing public proof now FAILS |

This worker's actual command receipts (backend working directory unless noted):

- Baseline `NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'G25'`:
  `Test Suites: 5 passed, 5 total`; `Tests:       74 passed, 74 total`.
- First expanded run hit fixture setup error `OTP code key is unavailable`.
  The test now installs a synthetic test-only root and removes it after the
  suite; no credential file was read. This was not a product finding.
- Final same focused G25 command:
  `Test Suites: 1 failed, 6 passed, 7 total`;
  `Tests:       1 failed, 87 passed, 88 total`.
  The retained failure diff is `+   "attempts_remaining": 4,` at the equality
  assertion. This is a regression finding, not a passing closure receipt or a
  mutation proof.
- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`:
  `G25_TSC_EXIT=0`.
- `npx eslint src/auth/public-surface-census.G25.spec.ts src/auth/public-surface-challenges.G25.spec.ts src/auth/public-surface-refusals.G25.spec.ts`:
  `G25_ESLINT_EXIT=0`.
- `npx prettier --check src/auth/public-surface-census.G25.spec.ts src/auth/public-surface-challenges.G25.spec.ts src/auth/public-surface-refusals.G25.spec.ts src/auth/public-surface-enumeration.json`:
  `All matched files use Prettier code style!`; `G25_PRETTIER_EXIT=0`.
- Repository root, `set -o pipefail; node scripts/check-cross-surface-source-proofs.mjs | tail -1`:
  `PASS`.

No canonical backend, Docker, staging, live-provider, or owner-review receipt is
claimed. The following original receipt is historical, from the prior worker;
its references to "this session" do not refer to this follow-up execution.

## Requirement

> Public/pre-auth and trusted meta-control operations are explicitly
> enumerated; the TCB is small, mutation-proven and cannot perform ordinary
> tenant effects.

Source: docs/architecture/PREFLIGHT_CHECKLIST.md:64-66.

The supplied G2.5 record measured three suites / 29 tests, not exhaustive
controller/service denial behavior or an approved enumeration. Its to_close:

> Add no-tenant-effect proofs for the remaining public routes (identity ceremonies, token-bound acceptances, machine callbacks) and an approved public/pre-auth enumeration to compare against.

## Artifacts and scope

- docs/evidence/preflight-g2-5-public-enumeration-20261130.md:1 is a conservative
  checked-in enumeration selected from backend/operation-catalogue.json using
  public_marker OR auth_class != supabase-session. Each entry retains the exact
  operation identifier, auth class, public marker and a justification/review
  obligation. Selection returned `G25_ENUMERATION: 279 conservative candidates; PROPOSED awaiting CTO review`.
  none-declared is not interpreted as proof of public reachability. Unclassified
  edge operations and meta-control operations are not silently discarded.
- backend/src/auth/public-surface-refusals.G25.spec.ts:36 exercises both disabled
  username handlers for known/unknown input with a database-access tripwire.
  Both reject with the identical GoneException and access no database model.
- backend/src/auth/public-surface-refusals.G25.spec.ts:60 exercises the real
  AuthVerificationController and AuthVerificationService for wrong challenge
  handles and known/unknown addresses. Both resend and verify return their exact
  generic refusal bodies; only verification_codes.findFirst is allowed. Any
  access to another model throws. No tenant fixture is queried or mutated.

These are structural fixed-work proofs for the tested missing-challenge and
unconditionally-disabled branches, not measured provider timing or real-database
proofs. The address labels do not represent provisioned accounts. Known valid
challenge plus wrong code is NOT covered by this addition.

Applicable clauses: SECURITY_SPEC.md SEC-ERR-AC-002; API_DESIGN_SPEC.md
API-OP-AC-001; PLATFORM_INVARIANTS_SPEC.md INV-SEC-082. UX_SPEC.md section 2
requires explicit authority/release state and does not grant anonymous authority.
No new gate, suppression, baseline change, mutation proof, OpenAPI regeneration,
corpus regeneration or reachability-manifest regeneration is introduced.

## Execution receipts

Commands below ran in this session. Result lines are verbatim; shell-reported
exit codes are separate lines in the command output.

From backend/:

1. Before changes, `npx jest --maxWorkers=3 src/auth/public-surface-allowlist.G25.spec.ts src/auth/public-surface-effects.G25.spec.ts src/auth/public-surface-token-bound.G25.spec.ts`:
   `Test Suites: 3 passed, 3 total`
   `Tests:       29 passed, 29 total`
   `G25_BASELINE_EXIT=0`
2. The same row command after additions:
   `Test Suites: 3 passed, 3 total`
   `Tests:       29 passed, 29 total`
   `G25_ROW_EXIT=0`
3. `npx jest --runInBand src/auth/public-surface-refusals.G25.spec.ts`:
   `Test Suites: 1 passed, 1 total`
   `Tests:       4 passed, 4 total`
   `REFUSALS_FINAL_EXIT=0`
   Each parameterized proof above contributes two cases.
4. `NODE_OPTIONS=--max-old-space-size=8192 npx prisma generate`:
   `PRISMA_EXIT=0`
5. Initial `npx tsc -p tsconfig.build.json --noEmit`:
   `FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory`
   `TSC_EXIT=134`
   Retried `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`:
   `TSC_8GB_EXIT=0`
6. `npx eslint --max-warnings=0 src/auth/public-surface-refusals.G25.spec.ts`:
   initial formatting findings were corrected; final `ESLINT_FINAL_EXIT=0`.
7. Combined command `npx jest --runInBand src/auth` followed by
   `npx jest --runInBand --testPathPatterns '(census|openapi|contract|ratchet|invariant|projection|conformance|catalogue|scope-matrix|inventory)[^/]*\.spec\.ts$'`:
   tool returned `Error executing tool 'terminal': timed out after 420.0s`.
   No retained result/exit-code line was returned for either suite. Neither is
   claimed passing; the second command's execution is unconfirmed.

From repository root:

- `node scripts/check-release-catalogue.mjs`: `RELEASE_EXIT=0`;
  `release-catalogue: entries=102 failures=0 catalogue_unmapped_binding_total=3124 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)`
- `node scripts/check-tenancy-invariants.mjs`: `TENANCY_EXIT=0`;
  `tenancy invariants: 541 findings (TENANCY-001=534, TENANCY-002=7); 213 current / 213 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 317 triaged BASELINE; 9215 tenant-scoped calls scanned`
- `SCAN_ROOT=backend/src TEST_SUFFIXES=.spec.ts LABEL=backend EXCLUDE_CATCH_SWALLOW=1 BASELINE_FILE=backend/.vacuous-test-baseline MIN_FILES=1300 MIN_BLOCKS=19000 sh scripts/portal-vacuous-test-ratchet.sh | tail -1`: `PASS`, `VACUOUS_EXIT=0`.
- `python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root . | tail -1`:
  `PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)`, `LEDGER_EXIT=0`.
- `node scripts/check-cross-surface-source-proofs.mjs | tail -1`: `PASS`, `SOURCE_PROOFS_EXIT=0`.
- `node scripts/check-spec-traceability.mjs | tail -1`: `PASS`, `TRACEABILITY_EXIT=0`.

Pipelines ran with pipefail. Local checks are not a canonical backend receipt.

## Remaining closure obligations

This does NOT make G2.5 MET. CTO review of the proposed enumeration is pending.
The conservative unresolved-auth candidates need route-specific review, rather
than treating lack of local session metadata as approved anonymous access.
The remaining identity ceremony routes, token-bound acceptances, signed provider
callbacks, service-role callbacks and trusted meta-control need exhaustive
controller-plus-service known/unknown and anonymous/wrong-token scenarios with
explicit database effects, response status/body and monotonic timing-class
assertions. The four new cases cover only the boundaries described above.
They do not replace those proofs. Full auth-folder and census validation has no
returned completion receipt because of the tool timeout. No Docker, staging,
device or owner-signature evidence was produced. No new mutation proof was run,
as prohibited by the task; any required CTO mutation proof remains external.

## G25-VERIFY-001 resolution (CTO, 2026-11-30 22:55 CST)

Fixed in the commit after a22abcc8be. `AuthVerificationService.verify` now spends the per-challenge attempt
budget for every guess and answers a wrong code with the same body (`invalid_code` plus `attempts_remaining`)
whether or not the email owns the challenge. The per-address budget is spent only for a matched pair
(`spendVerificationAttempt(..., matched)`), so an unmatched guess cannot lock another address out of verifying
and INV-SEC-014 (the address budget bounds guesses across challenges) is unchanged.

- Proof: `public-surface-challenges.G25.spec.ts` "a wrong code must not reveal whether the email matches the
  challenge" passes; the four unmatched-guess cases and `public-surface-refusals.G25.spec.ts` assert that only
  `email-verify-attempt:<handle>` is spent.
- Result line: `Test Suites: 95 passed, 95 total` / `Tests: 849 passed, 849 total` for
  `--testPathPatterns 'G25|auth-verification|verification|onboarding'`.
- Mutation: always spending the address budget (removing `if (!matched) return perChallenge;`) gives
  `Tests: 6 failed, 10 passed, 16 total` on the two G25 specs; restored: `16 passed`.
- Residual, not closed here: an expired challenge still answers `code_expired` only for a matched pair, and an
  exhausted address budget answers `max_attempts_exceeded` only for a matched pair. Both need the opaque handle
  AND the matching email, which the legitimate requester already holds together. No timing claim is made.
