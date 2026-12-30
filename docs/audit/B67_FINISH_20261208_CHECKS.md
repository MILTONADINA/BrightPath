# Batch 67 finish: focused checks and the remaining ledger blocker

This continuation follows the task's 18:25 CTO correction: run each named
failing check, not the pre-accept battery or the full client/backend suites.
This is local component evidence, not convergence, release or deployment
approval.

## Change made in this continuation

`backend/src/common/deployment-cron-routes.spec.ts` now uses a direct
constructor assertion instead of a double cast. The effects registry stores the
actual Jest spy type rather than a callable mock type. A focused TypeScript
semantic check found the latter mismatch; the ordinary backend build excludes
spec files. No assertion, production behavior, baseline, floor or image pin was
changed.

## Retained repairs and focused evidence

| Item                                    | Retained commit(s)                            | Command and observed result                                                                                                                                                                                                                                                                                     |
| --------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a: backend formatting/lint              | `67b0532b8a`, `906b5a700b`                    | Prettier over all changed backend source TypeScript: `changed backend prettier exit=0`; ESLint over the same files: `changed backend eslint exit=0`.                                                                                                                                                            |
| b: synthetic URI history candidates     | `379d74410c`, `930beb6b3a`                    | `trufflehog git file://. --since-commit origin/dev --no-verification --json --no-update`, with the mirror's branch-commit metadata filter: `trufflehog candidates in branch commits: 0`; scanner and parser both exit 0. The two affected Node test files pass 32 tests together.                               |
| c: gate-integrity parser setup locator  | `964b273921`                                  | `node --test --test-reporter=tap scripts/scan-edge-unchecked-writes.test.mjs`: 24 passed, zero failed, exit 0. The action remains SHA-pinned; its version label precedes the frozen install. All seven workflow run steps also pass when extracted and executed locally without reinstalling.                   |
| d: disposable bucket compose image pins | `8dc9316153`                                  | `node scripts/run-file-bucket-bootstrap-proof.mjs`: both real-Storage runs exit 0; the second reports `PASS bootstrap: buckets=7 created=0 probes=21`; cleanup reports zero project containers, volumes and networks. No staging compose project is used.                                                       |
| e: cron source-only proof               | `d3c8435e1e` plus this continuation           | `node scripts/check-cross-surface-source-proofs.mjs`: `PASS`, exit 0. Cron HTTP tests discover the compiled module graph and execute the actual guard. Restored focused suite: 22 passed, exit 0.                                                                                                               |
| f: backend vacuity                      | `eca0d86283`                                  | The pre-accept backend-parameterized `scripts/portal-vacuous-test-ratchet.sh` reports `backend vacuous tests: 26 (baseline 26) over 55520 tests in 6777 files`, then `PASS`, exit 0. Assertions are unconditional, retaining the disabled/enabled expected outcomes.                                            |
| g: closure-ledger integrity             | `72068e1174` retained; remaining item blocked | `python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root .`: exit 1; entries 180, 182 and 183 still report `changed since CLOSE`. See below.                                                                                                                           |
| h: portal typecheck                     | `682100a44b`                                  | `NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 bash scripts/portal-typecheck-ratchet.sh`: exit 0. App, E2E, Stripe and generated Supabase-client subcontracts all report zero errors.                                                                                                                       |
| i: prepared PostgreSQL runner patch     | `c589387cfc`                                  | `git diff --exit-code 2bbc197bcb c589387cfc --` the six runner paths is empty, exit 0. The prepared patch is already present, so no duplicate cherry-pick was made. `node scripts/run-pg-effect-fences.mjs --selftest` reports `PG_FENCES_SELFTEST PASS`, exit 0. A real PostgreSQL fence run was not repeated. |
| Additional logged gate 36 failure       | `67f7cb1573`                                  | `node scripts/check-portal-orphan-tests.mjs --selftest` and the portal scan pass. `vitest run src/tests/security/portal-csv-guard.test.ts --maxWorkers=2`: 2 passed, exit 0.                                                                                                                                    |

The nine-file focused backend run passed 154 tests, exit 0. It includes the cron
route and machine-route HTTP suites, support-alert delivery, and all six unique
regression files named by the ten ledger entries below. This is not a canonical
backend receipt.

## Ledger review and blocked maintenance

Each review compares the regression file against `origin/dev`:

- 137 / onboarding-6: acceptance-integrity adds provider-email query and execute
  doubles; no assertion changed.
- 138 / onboarding-7: inviter-ceiling adds the provider-email query double; no
  assertion changed.
- 139 / onboarding-8: same acceptance-integrity fixture changes as 137; no
  assertion changed.
- 140 / onboarding-9: legacy-school adds the provider-email query double; no
  assertion changed.
- 180 / users-11: NOT fixture-only. At
  `backend/src/users/users-tenancy-convergence.spec.ts:142-144`, the three null
  context assertions became the exact surviving tenant/school values. The
  earlier closed finding prohibited the foreign-tenant move. CTO-TENANT-BIND-002
  in INV-TENANCY-027 now expressly permits a membership-proven lifecycle
  transition, but the old ledger artifact and its revert proof still describe
  the earlier contract. Do not certify this as an unchanged regression binding.
- 182 / users-13: its school-target rejection and no-create assertions remain
  unchanged; its shared file also contains the users-11 contract change and the
  provider-email fixture addition.
- 183 / users-14: its creator read-back assertion remains unchanged; its shared
  file also contains the users-11 contract change and the provider-email fixture
  addition.
- 184 / users-15: identity-email-binding adds the provider-confirmed email query
  double; no assertion changed.
- 185 / users-16: same identity-email-binding fixture change as 184; no
  assertion changed.
- 188 / users-19: attach-invitation-gate adds the provider-confirmed email query
  double; no assertion changed.

The checker header defines a pure derivation. Its CLI exposes only `--state` and
`--root` (plus help), not a rebind/write/maintenance mode. The canonical
verification document contains no ledger rebind procedure. The previously
committed seven hash updates are retained, but this continuation cannot certify
that they used a sanctioned mode. No lifecycle state or hash pin was
hand-edited.

Required follow-up: provide the sanctioned source-bound reclosure/rebinding
operation and reconcile users-11 with the approved lifecycle contract. Then
replay the finding-specific revert proofs and rerun gate 66. This is the only
named a-i item left blocked; the task explicitly permits stopping this item
while completing the others.

## History and mutation proof

No history was rewritten in this continuation. A byte comparison independently
verified that `eb10467cd1` equals `d9b4982b16` plus exactly the two intended
runtime-assembled synthetic URI substitutions, with no other changed paths. The
history candidate scan above covers the current branch commits.

Mutation: temporarily let the production `CronSecretGuard` admit every HTTP
request. The unchanged focused cron HTTP suite exited 1 with 21 failed and one
passed test; the failure was `expected 401 "Unauthorized", got 200 "OK"`.
Restoring the guard restored all 22 tests, exit 0. The guard has no final diff.
The effects-registry type correction does not change those assertions.

## Self-check and scope

The self-check ran: spec traceability, tenancy invariants, behavioral proofs,
ratchet-maintenance policy, gate floors, verification wiring, portal vacuity,
OpenAPI compatibility, response schemas and deterministic freshness all
exited 0. The portal vacuity count remains 1443 at baseline 1443. Added source
lines in the batch contain six pre-existing cast expressions moved by formatting
or constructor arity edits; the expression multiset is six added versus twenty
removed, with no new expression allowance. The strict added-line-only check
therefore does not pass literally. Remaining moved sites are
`backend/src/attendance/tertiary-feature-phone.controller.delegation.spec.ts:94,103`
(generator-owned),
`backend/src/common/session-custody/session-custody-probes.spec.ts:26-27`, and
`backend/src/platform/platform-system-custody.spec.ts:89-90`. These were not
rewritten as unrelated fixture refactors. Backend source cap/query subgates
pass. The only changed backend source file in this continuation is a 151-line
exempt spec; no DTO, controller, generated contract, migration, new test file or
new executable script was authored. No same-shape site remains in this spec.
Broader source-proof debt remains visible in the passing ratchet output; this
work does not claim to remove it.

NOT RUN: the pre-accept battery; full backend, portal and Flutter suites;
Playwright journeys; migration application/replay; real PostgreSQL fence runner.
The orchestrator owns full-suite and battery execution after the ledger blocker
is resolved. No push, deployment or live-provider action was performed.

DECISIONS TAKEN: retain the previously prepared runner change instead of
applying it twice; use the existing interpreter with PyYAML after the default
interpreter reported a missing module; stop ledger maintenance rather than
hand-edit state or certify the changed users-11 contract as fixture-only.
