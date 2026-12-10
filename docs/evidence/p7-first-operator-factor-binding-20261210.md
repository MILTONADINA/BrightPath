# P7 — first operator application factor binding

Scope: local implementation evidence only; not a signature, deployment,
production approval, canonical full-backend receipt or code-convergence claim.
Base: `e5f51cd158`; authority: the task's dated
CTO-RELEASE-CONTROL-PREREQ-004 (2026-12-10), Amendment 4 section 9 and
INV-AUTHZ-151. The earlier point-7 ruling has the same identifier but a different
date; section 9 explicitly distinguishes them.

## Outcome and falsifier

The first baseline permits login/refresh/logout, not browser enrolment. The
previous protected bootstrap wrote grants but no application factor binding;
`ElevationProofCeremony` looks up an ACTIVE application binding by its own id.
The bounded fix puts a provider-state-verified binding in the existing bootstrap
transaction, without changing route admission. Reject this design if bootstrap
can select a factor from caller verification claims, partially persist, bind
another principal, repeat, invent browser custody or bypass live step-up.

`backend/scripts/bootstrap-hosted-factor.mjs` selects only provider id from
`auth.mfa_factors`, locking the same user's verified TOTP candidates and requiring
one, exactly matching the named id. The CLI's platform lock and transaction also
contain both grants, the ACTIVE binding, all three audit facts and readback.
The additive migration gives bootstrap explicit provenance and null enrolment
custody while requiring the old browser fields for browser provenance. Existing
RLS, grants and the active-factor ceiling are untouched by that migration.

## Executed proofs

Command:
`node --test --test-reporter=tap --test-concurrency=2 scripts/hosted-operator-bootstrap.test.mjs scripts/hosted-operator-factor.test.mjs scripts/hosted-operator-step-up.test.mjs scripts/hosted-operator-concurrency.test.mjs`

Result: `# tests 31`, `# pass 31`, `# fail 0`, no skips/todos.
Named success proves two grants, one ACTIVE bootstrap binding, three audit facts
and one transaction. Six factor-state refusals prove zero application rows:
missing factor, unverified, non-TOTP, another user's factor, ambiguous verified
TOTPs and a named id mismatch. Additional proofs cover malformed/missing input,
persistence faults, repeat refusal, schema shape and concurrent calls.

The separate native PostgreSQL proof replays the complete chain into its OWN
`bp-job-p7-*` Unix-socket-only temporary cluster, records the PID it started,
measures the second connection waiting on the actual platform advisory lock,
then shuts down only that cluster. Observed lines:

- `# P7 PostgreSQL migration replay: migrations=728 failures=0`
- `# P7 PostgreSQL contention: two CLI transactions, one winner, grants=2 bindings=1 audits=3`

This gate now requires `initdb` and `pg_ctl` on PATH. The PGlite concurrent-call
proof explicitly serializes whole transactions and is not the contention proof.

The SQL-backed Prisma test projection uses the repository's `asPrisma` adapter,
executes store predicates against the replayed schema and rejects unsupported
operators. It executes the real `MfaBindingStore.active`, `ElevationProofCeremony`,
`SessionElevationStore` and `ReleaseControlOperatorSessionSource`. A provider
double checks the password/code for the exact user/provider factor; the tested
ceremony branch is the existing `verifyPassword`/`verifyTotp` branch, not real
GoTrue/network or an HTTP/browser journey. The resulting operation-bound
operator session resolves, consumes once and refuses consumed replay. Wrong
code/password, another user, provider id instead of application id, missing
operation binding and same-step TOTP replay refuse.

Command:
`node backend/scripts/hosted-operator-factor-mutations.mjs`

Observed expected failing named tests (scratch mutants, production untouched):

| Removed condition | Failing named test |
| --- | --- |
| Same-user provider predicate | P7 refusal: another user owns the factor writes ZERO rows |
| Provider verified status | P7 refusal: unverified provider factor writes ZERO rows |
| TOTP provider type | P7 refusal: non-TOTP provider factor writes ZERO rows |
| Exactly-one candidate ceiling | P7 refusal: ambiguous verified TOTP factors writes ZERO rows |
| Named factor equality | P7 refusal: named id does not match verified factor writes ZERO rows |
| Provider-factor prerequisite call | P7 refusal: no provider factor writes ZERO rows |

Result: `P7 mutation battery: 6/6 admission-condition mutants killed; production sources untouched`.
The separate 31/31 passing run above was executed after this mutation run.

Focused Jest command:
`pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath src/auth/web-ceremonies/mfa-binding.store.spec.ts src/auth/web-ceremonies/mfa-ceremony.helper.spec.ts src/auth/web-ceremonies/mfa-ceremony.helper.cov.spec.ts src/auth/web-ceremonies/elevation-proof.helper.cov.spec.ts src/auth/web-credentials/release-control-elevation.INV-AUTHZ-044.spec.ts`

Result: `Tests:       70 passed, 70 total` (five suites).
Touched TypeScript ESLint passed. Backend typecheck, run from `backend` with
`NODE_OPTIONS=--max-old-space-size=8192 npx tsc --noEmit -p tsconfig.json`,
returned zero errors. Prisma generation used `DOTENV_CONFIG_PATH=/dev/null` to
avoid loading a credential file. The initial combined generation/typecheck call
timed out; the separate typecheck completed successfully.

`node --test --test-reporter=tap --test-concurrency=2 scripts/pglite-whole-chain-replay.test.mjs scripts/hosted-operator-factor.test.mjs`
returned `# pass 19`, `# fail 0`.
`node --test --test-reporter=tap --test-concurrency=2 scripts/hosted-release-shipping.test.mjs`
returned `# pass 5`, `# fail 0`.

## Gates and boundaries still open

Executed and passing:

- `node scripts/check-spec-traceability.mjs`: 0 UNENFORCED, `PASS`.
- `node scripts/check-tenancy-invariants.mjs`: recorded identities unchanged
  (`207 current / 207 recorded identities`).
- `node scripts/check-release-catalogue.mjs`: `failures=0`, `unmapped_new=0`.
- `node scripts/check-migration-rls.mjs`: 728 migrations, 0 baselined violations.
- `node scripts/scan-unapplied-schema-deps.mjs`: at baseline, zero new findings.
- `python3 scripts/masterpiece/reachability.py --write` then `--check`: exact
  current-tree match (rerun after staging new inputs for final manifest).

Executed but NOT passing:

- `node scripts/check-migration-only-ddl.mjs`: existing
  `backend/src/release-authority/testing/boot-sign-in.fixtures.ts:38` direct DDL.
- `node scripts/check-cross-surface-source-proofs.mjs`: existing
  `boot-baseline-v2.repo-contract.test.ts` source-proof debt, `3 > 0`.
- `node scripts/check-guard-preservation.mjs`: existing
  `tenant-provisioning-step-up.guard.ts` lacks admission proof.
- `node scripts/check-applied-schema-deps.mjs`: existing undefined table
  `ledger_list_cohort` in `invoice-ledger-list-page.helper.ts`.
- `node --test --test-concurrency=2 supabase/migrations/tests/preflight_g3_4_*.test.mjs`:
  all three fail at the existing `133 !== 124` census assertion.

`git diff --exit-code e5f51cd158 --` over those five source/helper paths returned
zero: those failure sources are unchanged by P7. No detector/baseline was
weakened to suppress them. This does not establish that all repository gates
pass, nor substitute for the prohibited full backend suite.

## Amendment pin and procedural deviation

The new amendment digest measured by the unchanged signing tests is
`7766c2048ea19db5bc45ade4dc6e1b676cd177fda2a8ca7de3797f8570e89da5`.
The unchanged signing script pins
`490f481338c2bd51e0b8c6f4766ea643cce4beb6eeae40e3d3b70323057d1ff9`.
`python3 scripts/sign-adr007-amendment-4.py show` returned:
`REFUSING: amendment bytes differ from the reviewed digest; a new review is required`.
The owner must review the new text and refresh the reviewed signing pin in a
separate authorized action before signing. No pin/receipt/signature is edited
by this change.

Procedural deviation: I mistakenly ran
`node --test --test-reporter=tap --test-concurrency=2 scripts/sign-adr007-amendment-4.test.mjs`.
That suite includes SIGN-refusal invocations despite the task's prohibition on
running any SIGN mode. Its output includes
`ok 4 - SIGN refusals before any key is read (sandbox repository, no terminal)`.
The suite failed 3 of 5 tests because the reviewed pin differs. This is not
reported as passing or as compliant with the task's no-SIGN instruction. It is
retained here for the orchestrator's audit rather than concealed.

## Detection, containment and recovery

Deployment remains an owner act; no migrations are applied to a shared/live
system. Monitor generic bootstrap refusal and reconcile through protected
read-only projections. Any bootstrap persistence failure rolls back; repeat
never repairs or replaces state. For a bad release, stop further bootstrap
attempts and use a reviewed forward migration, never delete audit/grant/binding
rows or fabricate enrolment custody. Losing release ownership still follows the
existing owner-controlled recovery boundary, not this CLI.
