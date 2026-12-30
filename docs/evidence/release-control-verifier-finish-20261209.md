# Release-control verifier repair — bounded local evidence

Scope: the independent verifier's Finish-D findings on
`fix/release-control-runtime-20261208`. This is a repair of the partial
contract/runtime foundation, not activation, canonical backend closure,
code convergence, production readiness or an owner acceptance receipt.

## Authority and implementation

INV-AUTHZ-044 and ADR-007 Amendment 4 ruling R1 require use-time authority,
session/factor binding and single-use spending in the effect transaction.
`consumeReleaseControlElevation` now uses that transaction to re-read the live
platform session and epoch, live operator/release-owner grants (including read
completeness), and active factors. Its conditional update binds the elevation
to the current session generation and the current factor identity/version.
The same helper protects direct grant/revocation consumers, not only the
operator-session source. Invalidated authority returns false before spending.

The specification's INV-AUTHZ-110 citation is aligned with the frozen amendment
and runtime pin: sha256:490f481338c2bd51e0b8c6f4766ea643cce4beb6eeae40e3d3b70323057d1ff9.
The amendment and owner acceptance receipt were not edited or created.

## Test-first and mutation observations

From `backend/`, the invalidation proof is:

    npx jest -c jest.repo-contract.config.js --runTestsByPath src/release-authority/release-control-operator-session.repo-contract.test.ts --maxWorkers=2

The newly added six invalidation cases were first run against the original
spend implementation with `-t 'refuses spending after'`: exit 1,
`Tests:       6 failed, 18 skipped, 24 total`, each rejecting `Received: true`
where false was required. Changes are made inside the spending transaction,
after a successful resolve: owner expiry, operator expiry, generation
rotation, factor version, factor identity and factor replacement status.
The restored complete file reports exit 0:
`Tests:       24 passed, 24 total`.

Temporary production mutations, all restored:

- Owner absence refusal disabled, `-t 'refuses spending after owner-expiry'`:
  exit 1, `Tests:       1 failed, 23 skipped, 24 total`.
- Session generation update predicate removed, `-t 'refuses spending after generation'`:
  exit 1, `Tests:       1 failed, 23 skipped, 24 total`.
- Factor identity/version update predicates removed, `-t 'refuses spending after factor'`:
  exit 1, `Tests:       2 failed, 21 skipped, 1 passed, 24 total`.
- Admission false-consumer refusal removed and control-store consumer predicate
  inverted, running the transition regression file with `-t 'false consumer'`:
  exit 1, `Tests:       4 failed, 6 skipped, 10 total`. These permanent cases
  cover both admission actions and both control-store effects. They assert
  the registered refusal and that neither replay lookup nor effects run.

No gate, floor, baseline, ratchet or existing assertion was deleted or weakened.
The six flagged test files now use typed DTO/context/request fixtures and real
client/store/runtime instances with method doubles instead of forbidden casts.
The dedicated PostgreSQL fixture now provides a live session and active factor
because the shared spender requires them. Its real concurrency battery was
not executed here; only its harness-admission test ran without a database URL.

## Decisions taken and assertion changes

- Use the existing INV-AUTHZ-044 rule, rather than invent a new authority or
  modify the frozen amendment. Revalidate centrally so direct consumers cannot
  bypass the fix. Keep the existing optional-consumer contracts unchanged.
- Keep regression cases in the existing registered test files. The new
  `release-control.spec-helper.ts` is fixture support, not a new test suite.
- `release-control-operator-session.repo-contract.test.ts:476` and `:515`:
  `REVOKER_NOT_RELEASE_OWNER` -> `STEP_UP_REQUIRED`. Both are still exact
  refusal assertions with the original no-effect assertions preserved; the
  strengthened spending boundary now refuses before the revocation body.
- `elevation-ceremony.controller.spec.ts`: replace the invalid
  `SECURITY_SETTINGS` fixture purpose with typed `ROLE_GRANT`; retain exact
  purpose forwarding and response assertions. The context assertion compares
  the actual composed context and exact request instead of an untyped marker.
- No migration, controller or DTO was changed. No new OpenAPI projection is
  required for this spend-only implementation change.

## Completed diagnostic checks

- Focused backend run with `--runTestsByPath`, `--maxWorkers=2` and
  `--detectOpenHandles`: exit 0, `Test Suites: 11 passed, 11 total`,
  `Tests:       103 passed, 103 total`. The session source PGlite file is
  separate, as recorded above. This is not the canonical full backend run.
- `NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 npx tsc -p tsconfig.build.json --noEmit`:
  exit 0 after adding the missing delegate to the transaction port.
- Changed backend TypeScript ESLint with `--max-warnings=0`: exit 0.
- Wiring script ESLint using the existing hosted-bootstrap JS configuration:
  exit 0. Before the regex fixes it reproduced
  `✖ 7 problems (7 errors, 0 warnings)`.
- `node --test scripts/r122-verification-wiring.test.mjs`: exit 0,
  `ℹ pass 48`, `ℹ fail 0`.
- `node scripts/check-spec-traceability.mjs`: exit 0.
- `node scripts/check-tenancy-invariants.mjs`: exit 0 with the existing
  recorded identities and sanctioned/triaged findings.
- `node scripts/check-behavioural-proofs.mjs`: exit 0.
- `node scripts/check-ratchet-maintenance-policy.mjs`: exit 0.
- `node scripts/check-gate-floors.mjs`: exit 0, all 104 gates parsed.
- OpenAPI breaking and response-schema checks: exit 0, existing exception and
  omission baselines unchanged.
- OpenAPI freshness initially timed out at 180 seconds. The required background
  rerun with `nice -n 10`, an 1800-second command timeout and increased heap
  returned exit 0:
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`.
- `gitleaks detect --log-opts="origin/dev..HEAD" --redact --no-banner`:
  exit 0 before the repair commit, `no leaks found`.

The PGlite test prints a Prisma idle-client connection-termination diagnostic
at fixture shutdown while returning exit 0. Earlier normal Jest worker runs
also printed a forced-worker-exit warning; the final focused run with
`--detectOpenHandles` returned without that warning. Neither diagnostic is
represented as canonical closure.

The requested self-check ran: changed-file lint, production type check,
traceability, tenancy, behavioural proofs, ratchet policy, gate floors, wiring,
OpenAPI freshness/breaking/response schemas and diff whitespace checks. The
pending full branch diff scan returned `SELF_CHECK_PENDING_PROHIBITED_CODE_LINES=0`.
The same-shape sweep found eight definition/import/call references: the sole
production spending helper and its operator-session caller, plus the two
database-backed test consumers. All production consumers use the strengthened
helper; no remaining bypass site was identified. No service/controller file
grew in this repair, no portal test changed, and no new test file requires
registration.

## Outstanding orchestrator responsibilities

Full backend/portal/Flutter suites: NOT RUN (orchestrator). Full canonical
backend receipt regeneration belongs to the orchestrator's full-suite run.
The receipt check here returned exit 1 with the exact existing blocker:

    FAIL: canonical backend receipt is stale: backend dependencies changed (8cf4fc453cf2 -> 448499f02a42)

No canonical closure, exhaustive conditional-mutation coverage, activation,
owner-signature or release-readiness claim is made by this evidence note.
