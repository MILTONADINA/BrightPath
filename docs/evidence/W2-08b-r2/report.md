# W2-08b verifier FIX — round 2

## Scope and authority

This bounded worker follows the supplied verifier findings and CTO answers on
`fix/cw2-08b-mpesa-admission-siblings-20261207`, starting at
`c244b685d4f64a0c2387ffec76f4fcbb737e5b3d`. The governing requirement is
INV-MONEY-042: absence of PROMPT authority must refuse before gateway reads,
reservations, pending payments or provider calls. This is local implementation
and diagnostic verification evidence only, not canonical backend coverage,
code convergence, release approval or live-provider evidence.

## Findings and changes

1. `backend/src/finance/legacy-prompt-admission.guard.ts:96-147` now resolves
   the tenant/school-scoped invoice and reads its MONEY/PROMPT decisions before
   resolving gateway configuration. No PROMPT candidate gives the existing
   canonical 403 refusal, retaining the school-scoped denial audit. The original
   decision snapshot is supplied to `admitLegacyPrompt`; it is not reloaded
   between the presence check and exact tuple evaluation. The existing exact
   tuple and dispatch-time decision-id checks remain in force. Subscription
   prompts remain unresolved/denied rather than gaining an invented scope.
2. `backend/src/finance/prompt-dispatch-admission.W2-08b.http.spec.ts:453-474`
   retains the status, public code, dispatch-loader and no-effect assertions,
   and additionally requires zero admission-loader and settings-delegate reads
   for NONE, COLLECTION and REFUND on all four named routes:
   `/finance/mpesa/initiate`, `/finance/payments/mtn/initiate`,
   `/finance/payments/airtel/initiate`, `/payments/airtel/initiate`.
3. `backend/src/finance/finance-request-identity.controllers.spec.ts:146-168`
   now supplies the immutable guard-produced admission context when directly
   invoking decorated handlers for identity isolation. Existing
   ForbiddenException/UnauthorizedException assertions were not replaced or
   weakened. Added response assertions retain the 403/401 shapes. Separate
   missing-admission cases at `:261-281` require DomainException, exactly 403
   and `PROVIDER.OPERATION.NOT_ADMITTED`, with no service invocation. No
   production identity check, HTTP status or public error code was changed.

No existing assertion was removed or replaced. The HTTP test title now names
its stronger pre-configuration-read requirement; the assertion changes are
additions, not replacements.

## Test-first reproduction and mutations

The exact commands, working directories, observed exit codes, output excerpts
and SHA-256 input/log bindings are in `receipts.json`. Loose `.log` files are
ignored by Git; the committed receipt preserves their decisive output excerpts.

- Before the fix, the strengthened HTTP and request-identity tests returned
  exit code 1: `Tests:       15 failed, 330 passed, 345 total` (`red.log`).
  Twelve failures were the admission configuration loader being called;
  three reproduced `Expected constructor: ForbiddenException` /
  `Received constructor: DomainException`.
- After the fix, the three focused suites returned exit code 0:
  `Tests:       374 passed, 374 total` (`green.log`).
- Configuration mutation: bypass the PROMPT-presence condition and resolve
  configuration for every invoice route. The selected HTTP matrix returned
  expected exit code 1: `Tests:       12 failed, 44 skipped, 56 total`
  (`mutation-config.log`). These are assertion failures on `getForTenant`,
  not compilation failures. The 44 unselected cases are Jest's name-filter
  accounting, not `.skip` annotations.
- Missing-admission mutation: remove the two-line missing-guard-output refusal
  in `promptDispatchArgs`. The identity suite returned expected exit code 1:
  `Tests:       3 failed, 289 passed, 292 total`
  (`mutation-identity.log`). All three new cases reached the failing service
  collaborator instead of refusing. The two mutations were tested in separate
  Jest invocations against their independent boundaries, then both restored.
- Restored focused run returned exit code 0:
  `Tests:       374 passed, 374 total` (`restored.log`).

## Final verification

All of the following commands returned exit code 0 in this worker session:

- Finance/financial module verification: `Test Suites: 400 passed, 400 total`
  and `Tests:       5365 passed, 5365 total` (`modules-final.log`). The explicit
  paths in `module-paths.json` match the verifier's directory scope, including
  `record-boundaries/finance`; integration specs are not part of this unit run.
  The launcher expands these paths into `--runTestsByPath`, with
  `--maxWorkers=2 --testTimeout=30000`. The earlier explicit-path module run
  also passed. This is not the whole backend suite or canonical coverage.
- Background backend production typecheck:
  `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`.
- Prettier `--write` on all four changed TypeScript files, then ESLint on the
  same files with `--max-warnings=0`.
- `node scripts/check-spec-traceability.mjs`: `PASS`.
- `node scripts/check-tenancy-invariants.mjs`: exit code 0 with the existing
  recorded findings; no zero-findings claim or baseline change.
- `node scripts/check-openapi-breaking.mjs`:
  `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`.
- `node scripts/check-openapi-response-schemas.mjs`:
  `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`.
- `node scripts/check-openapi-freshness.mjs`:
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`.
  This command builds the production graph and exports in its isolated
  placeholder-only environment. The tracked OpenAPI file is unchanged; no
  generated client edit or regeneration is required for an unchanged schema.
- `python3 scripts/code-quality-subgates.py god-files`:
  `PASS: 8161 source files scanned with four per-tree floors`.
- `git diff --check`: exit code 0.

No migration, deployment, push, production activation or provider ceremony is
part of this task. Canonical full-backend verification remains the canonical
runner's responsibility; this report does not substitute module tests for it.
