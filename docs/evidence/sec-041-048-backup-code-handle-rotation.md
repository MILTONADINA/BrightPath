# SEC-041 / SEC-048 local re-measurement

Scope: the current worker branch, starting at `514f7971bc`. This is local
implementation/regression evidence, not admission to dev, release approval,
provider conformance or deployment evidence. No migration was needed.

## SEC-041 — FIXED-NOW

The attack was written before the fix in
`backend/src/security/security.service.spec.ts`: two legacy verifications wait
until both have read the same unused row, then race consumption. The persistence
double evaluates the actual conditional write predicates. Baseline evidence:

- Command: `cd backend && npx jest --runTestsByPath src/security/security.service.spec.ts --maxWorkers=2 --testNamePattern=SEC-041`
- Output: `Received array:  [true, true]`
- Recorded baseline exit: `SEC041_BASELINE_RC=1`.

The legacy method now claims the exact row and owner with `is_used: false` in
`updateMany`, and reports success only for count 1. The sibling current
`mfa_backup_codes` consumer already uses an unused-state conditional SQL update;
an additional concurrent-consumer regression covers it without changing that
production path. The legacy facade is tested at service level: HTTP reachability
of that legacy method is not established or claimed here. No backup-code route
is added or activated.

Mutation: removing only the unused-state predicate from the fixed legacy claim
produced `Received array:  [true, true]` and `SEC041_MUTATION_RC=1` with the same
command. The predicate was restored. The final focused restored run returned
`Test Suites: 10 passed, 10 total`, `Tests:       179 passed, 179 total`, and
`FINAL_FOCUSED_JEST_RC=0` (including cookie-publication and native-refusal unit
regressions added to the existing controller suites).

Existing test assertion updated (same secure intent, stronger predicate):
`security.service.spec.ts`, valid unused code: an `update` call containing only
`data.is_used=true` -> an `updateMany` call including id, owner, unused state and
the unchanged used-state write. The original successful-result assertion remains.

## SEC-048 — FIXED-NOW

The HTTP attack was added before production edits to the existing isolated
PostgreSQL runner. It posts a real MFA challenge, then replays the pre-challenge
cookie through real Nest controllers, BFF intake/authenticator and SupabaseGuard.
The provider, identity validator and session-reader port are synthetic fixtures;
the assurance writer executes its actual parameterized SQL on PGlite. Baseline:

- Command: `cd backend && TS_NODE_COMPILER_OPTIONS='{"module":"commonjs"}' node src/auth/web-ceremonies/bff-mfa.pglite-runner.cjs`
- Output: `Error: expected 401 "Unauthorized", got 200 "OK"`
- Recorded baseline exit: `SEC048_BASELINE_RC=1`.

The shared custody writer now commits a new random handle digest, incremented
generation, re-sealed provider credentials, generation-bound session assurance,
proof consumption, handle history and audit together, under the existing
principal-then-session locks. An internal context-keyed WeakMap holds the
replacement handle only after commit; controllers publish it solely through the
existing bounded Secure HttpOnly cookie. Purpose proof creation uses the new
generation, so a previous purpose proof cannot cross the rotation.

Same-shape sweep and fixes:

- BFF sign-in challenge publishes the replacement cookie.
- BFF enrolment verification publishes it, except replacement's existing
  revoke-all path still clears the cookie.
- BFF password/TOTP purpose step-up publishes it and binds the newly granted
  purpose to the rotated generation.
- The legacy/native challenge refuses a validated BFF caller before any provider
  proof is spent; native callers retain their existing provider-session path.
- Refresh already has its own durable handle/generation CAS; it is unchanged.

The HTTP runner covers all three browser paths, old-cookie rejection,
new-cookie continuity, stale-CSRF rejection, cookie flags, private no-store
responses, no handle in JSON, native-route cookie refusal and history custody.
The existing audit-failure case now also asserts unchanged handle and no new
history row after rollback. Existing rotation invalidation assertions keep their
intent by incrementing the current generation rather than assigning the newly
valid generation 1; replay fixtures re-seal against the legitimate new binding.

Mutation: removing only `handle_hash = ${digest}` from the final generation-aware
session update produced `Error: expected 401 "Unauthorized", got 200 "OK"` and
`SEC048_GENERATION_MUTATION_RC=1` under
`node --test scripts/cross-repo-contracts/auth--bff-mfa.pglite.test.mjs`.
The update was restored. The restored runner returned
`EXPLICIT_HTTP_GATE_RC=0` with all 20 named scenarios.

## Decisions taken

- Enforce the refusing default on the native-only challenge for browser callers,
  consistent with ADR-005, SECURITY_SPEC section 1.6 and feature 42 FR-009/010.
- Increment generation as well as rotating the handle, preserving the
  old-generation proof fence rather than carrying old purpose authority forward.
- Register the existing attack suites and direct HTTP runner in the local gate;
  keep every existing gate/floor/baseline unchanged. The cross-repo wrapper's
  scenario assertion rises from 17 to the measured 20.
- Add INV-SEC-217 (origin/dev's maximum SEC id 196 plus the authorized 20),
  SECURITY_SPEC SEC-AUTH-AC-004 and the BFF feature-boundary contract row.
- Keep legacy backup-code hardening separate from provider-owned MFA activation.
- Full suites: NOT RUN (orchestrator). No Docker, live provider or migration apply.

## Self-check scope and inherited branch debt

The worker's added lines contain no type/lint suppressions. The branch-wide
comparison includes earlier, unrelated SEC-089 commits: the measured
`BRANCH_ADDED_SUPPRESSIONS=48` consists of inherited assertion casts. They are
not introduced by this task and were not silently rewritten or waived.
Likewise, `git diff origin/dev -- docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`
contains the inherited INV-TENANCY-089 addition as well as this task's additive
INV-SEC-217 clause. The task does not remove or reformat either clause.

OPEN QUESTIONS FOR THE CTO: resolve the inherited branch-wide suppression
self-check debt before claiming the whole branch satisfies that acceptance
criterion. The bounded fixes do not establish that whole-branch claim.

## Final local verification

| Command | Verbatim result / recorded exit |
| --- | --- |
| `cd backend && NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 npx tsc -p tsconfig.build.json --noEmit` | `BACKEND_TYPECHECK_RC=0` |
| `cd backend && NODE_OPTIONS=--max-old-space-size=12288 nice -n 10 npx nest build` | `BACKEND_FINAL_BUILD_RC=0` |
| `cd backend && node scripts/verify-build-artifact.js && node scripts/verify-build-catalogue.js` | `BUILD_ARTIFACT_AND_CATALOGUE_RC=0` |
| `node scripts/check-openapi-freshness.mjs` | `PASS: backend/openapi.json exactly matches a fresh deterministic export`; `OPENAPI_FRESHNESS_RC=0` |
| `node scripts/check-openapi-breaking.mjs` | `OPENAPI_BREAKING_RC=0` |
| `node scripts/check-openapi-response-schemas.mjs` | `OPENAPI_RESPONSE_SCHEMAS_RC=0` |
| `node scripts/shared-ts-projection.mjs --write && node scripts/shared-ts-projection.mjs --check` | `PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json`; `SHARED_TS_PROJECTION_RC=0` (projection unchanged) |
| `node scripts/check-spec-traceability.mjs && node scripts/check-tenancy-invariants.mjs && node scripts/check-behavioural-proofs.mjs` | `FINAL_SPEC_TENANCY_BEHAVIOUR_RC=0` |
| `node scripts/check-gate-floors.mjs && node scripts/check-ratchet-maintenance-policy.mjs && node --test scripts/r122-verification-wiring.test.mjs` | `FINAL_GATE_REGISTRATION_RC=0` |
| Changed TypeScript ESLint; JavaScript ESLint with recommended rules, Node globals and the existing Prettier rules | `CHANGED_TYPESCRIPT_ESLINT_RC=0`; `CHANGED_JAVASCRIPT_ESLINT_RC=0`; new controller unit additions: `COOKIE_REGRESSION_UNIT_RC=0` |

The backend type-aware ESLint config does not include the existing `.cjs`
runner, so the runner and its `.mjs` wrapper were additionally linted through
ESLint's JavaScript recommended configuration; no rule or repository config was
disabled or loosened. The invariant spec received no formatting changes.

## Clause id at batch integration

This work first took the id 216 for its clause. The input-and-replay fix (SEC-044, SEC-049) took the same id on a
parallel branch, so at integration into batch 71 this clause was renumbered to INV-SEC-217. The clause text is unchanged.
