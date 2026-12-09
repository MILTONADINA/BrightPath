# W2-03a round 3 — exact creation receipts

## Scope and authority

This implements the job's CTO ruling under INV-CONC-060. The required W2-01a
round-5 base was fetched from the local worker clone and merged, retaining its
create-only domain attachment, deny-only global collision checks, custody
quarantine and delayed cleanup checks. The inherited base audit document is
unchanged by this task.

F1 and F2 remained reproducible after combining the base protections. The first
session probe command (the staff, guardian and queue W2-03a attack specs with
`--runTestsByPath` and `--maxWorkers=3`) returned:

    Tests:       8 failed, 18 passed, 26 total
    R3_BASE_PROBES exit_code=1

The failing cases included concurrent creation, timestamp equality, marker-only
worker ownership manufacture and the stateful guardian conflict CAS. The worker
fresh-positive fixture also needed the newly merged custody fields/delegates.
These are mocked-provider boundary tests, not live-provider reproductions.

## Implementation

- Auth Admin `createUser` runs before invitation. Its exact returned identity id
  is admitted and persisted, with `auth_creation_operation: admin.createUser`,
  under the durable attempt's owner/stage/unresolved CAS before invitation or
  domain writes. Invitation responses cannot substitute another identity; even an
  attached foreign invitation response leaves the own-create receipt held.
- Creation-response loss, a rejected receipt write or a losing receipt CAS
  cannot authorize compensation. The owned attempt is held in
  `auth_indeterminate`; a stale owner cannot overwrite the winning receipt.
- Reconciliation never manufactures a creation receipt from an email, timestamp
  or echoed marker. Both indeterminate transitions and terminal resolutions
  compare owner and stage as well as the unresolved tenant/attempt identity.
- Foreground compensation, cleanup delegation and cleanup independently require
  the exact persisted create receipt. W2-01a custody and collision checks remain
  in addition to, not instead of, creation proof.
- Guardian import preserves the original neutral conflict after a successful
  terminal failure CAS when no fresh identity has been adopted. Its attack
  fixture now enforces the durable CAS rather than returning unconditional
  update success.
- INV-CONC-060 specifies creation-specific provenance, concurrent and same-tick
  counterexamples, indeterminate handling and the stale-worker CAS regression.
- The state is a string in existing JSON attempt metadata, not a database enum;
  no schema migration is introduced. No public DTO or OpenAPI schema is changed.

## Red/green and mutation evidence from this session

The creation-receipt and worker tests cover response loss, failed persistence,
zero-row receipt CAS, owner changes, stale reserved/auth-dispatching scans and
fresh same-tick positive compensation. Staff and guardian attacks cover both
concurrent foreign creation and timestamp equality.

Expected failing mutation runs (all use explicit `--runTestsByPath` and
`--maxWorkers=3`):

| Mutation                                                         | Command target                         | Exact output                                                                                  |
| ---------------------------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------- |
| Re-adopt invitation identity instead of the exact create receipt | staff and guardian W2-03a attack specs | `Tests:       4 failed, 8 passed, 12 total`; `R3_MUTATION_F1_ECHO_TRUST exit_code=1`          |
| Remove preservation of a durably failed guardian conflict        | guardian W2-03a attack spec            | `Tests:       1 failed, 5 passed, 6 total`; `R3_MUTATION_F2_CONFLICT_CAS exit_code=1`         |
| Remove independent create-operation receipt validation           | queue W2-03a attack spec               | `Tests:       2 failed, 14 passed, 16 total`; `R3_MUTATION_F1_RECEIPT_VALIDATION exit_code=1` |
| Remove terminal worker owner/stage CAS                           | queue receipt-CAS R3 spec              | `Tests:       1 failed, 1 passed, 2 total`; `R3_MUTATION_WORKER_CAS exit_code=1`              |
| Run foreign custody refusal before checking the exact created id | creation-receipt R3 spec               | `Tests:       1 failed, 5 passed, 6 total`; `R3_MUTATION_FOREIGN_RESPONSE_HOLD exit_code=1`   |

The terminal worker race was separately reproduced before its fix:
`R3_WORKER_CAS_RED exit_code=1`, then fixed:
`R3_WORKER_CAS_GREEN exit_code=0`. The attached-foreign invitation hold was
also reproduced (`R3_FOREIGN_RESPONSE_HOLD_RED exit_code=1`) and fixed
(`R3_FOREIGN_RESPONSE_HOLD_GREEN exit_code=0`).

With every mutation restored, the focused command explicitly named the saga,
rollback, staff, guardian, queue, custody, attachment, audit, quota and no-grant
regression files, plus the new receipt/CAS specs. It returned:

    Test Suites: 23 passed, 23 total
    Tests:       227 passed, 227 total
    R3_LOCAL_VERIFICATION suites=23 tests=227 failed=0 exit_code=0

This is focused local verification, not the canonical complete-backend runner,
coverage closure, code convergence, release approval or live-provider evidence.
The job prohibits the whole backend suite and live provider writes.

## Authorized existing-assertion replacements

Locations below refer to the formatted task tree. All affected tests remain;
no test was removed or skipped. Fixture-only additions supply the independent
create result and the legitimate W2-01a attachment/custody doubles.

- `backend/src/common/provisioning-ownership.attack.W2-03a.spec.ts:97`:
  `auth_dispatching` -> explicit `auth_indeterminate` for missing creation proof.
- `backend/src/common/provisioning-saga.helper.spec.ts:185,188`:
  dispatching/one write -> indeterminate/two writes (dispatch plus durable hold).
- `backend/src/common/provisioning-saga.helper.spec.ts:222,225-226`:
  BadRequest/resolved failure -> typed pending/unresolved indeterminate when no
  successful create receipt exists.
- `backend/src/common/provisioning-saga.helper.spec.ts:311` and
  `backend/src/guardians/guardian-import.service.spec.ts:334`:
  dispatching -> explicit indeterminate for creation response loss.
- `backend/src/staff/staff-core.service.spec.ts:290,303` and
  `backend/src/staff/staff.service.spec.ts:373`:
  generic failed-auth error -> typed provisioning pending for uncertain creation.
- `backend/src/staff/staff-core.service.spec.ts:472,475`:
  retry at dispatching with one invite -> retry at indeterminate with no invite
  after the create response is lost.
- `backend/src/staff/staff-identity-custody.r5.spec.ts:312-318`:
  absence verification grants verified custody, bans/deletes and resolves ->
  custody stays unknown, no matching ban/delete call, receipt stays unresolved
  without a creation receipt.
- `backend/src/queues/provisioning-attempt-reconciliation.service.spec.ts:139-150`:
  marker-only reconciliation success/cleanup delegation/owned id -> failed
  reconciliation with no adopted id and an explicit indeterminate hold.
- `backend/src/queues/provisioning-attempt-reconciliation.service.spec.ts:176-182` and
  `backend/src/queues/provisioning-ownership.attack.W2-03a.spec.ts:143-149`:
  no receipt write -> a durable indeterminate write; the separate no-cleanup and
  no-deletion assertions remain.
- `backend/src/queues/provisioning-ownership.attack.W2-03a.spec.ts:261-268`:
  fresh marker-only response-loss recovery creates proof and delegates cleanup ->
  recovery fails safely and records indeterminate, without manufactured proof.
- `backend/src/staff/staff-core.attack.W2-03a.spec.ts:251` and
  `backend/src/guardians/guardian-import.attack.W2-03a.spec.ts:188`: attached-identity
  invite-count assertions change
  one invite -> zero invites: the independent create-result custody check now
  refuses these mocked occupied identities before invitation. Their neutral
  refusal, unchanged-victim and no-deletion assertions remain.

The imported W2-01a base separately changes staff identity-row assertions from
upsert/update payloads to create payloads plus explicit no-update assertions.
Those base protections are retained. Compared with that imported base, the
tenancy catalogue only re-anchors the
same reviewed proof to its shifted line and re-seals its digest; no allowance,
floor, threshold, exception or debt baseline is added or relaxed.

## Gate results

Session command receipts available at report creation:

- `R3_TRACEABILITY_FINAL exit_code=0`
- `R3_TENANCY_FINAL exit_code=0` (including `selftest OK: 38 probe and ratchet cases hold`)
- `R3_OPENAPI_BREAKING exit_code=0`
- `R3_OPENAPI_RESPONSE_SCHEMAS exit_code=0`
- `R3_GOD_FILES_FINAL exit_code=0`
- `R3_ESLINT_FINAL exit_code=0` (changed TypeScript, zero warnings)
- `R3_FINAL_TYPECHECK exit_code=0`

- `R3_CAS_ESLINT exit_code=0` (final worker-CAS service and spec)
- `R3_FINAL_SAGA_ESLINT exit_code=0` (final saga and creation-receipt spec)
- `R3_OPENAPI_FRESHNESS exit_code=0`; `PASS: backend/openapi.json exactly matches a fresh deterministic export`
- `R3_INHERITED_AUDIT_UNCHANGED exit_code=0`

No OpenAPI regeneration or shared projection change is needed: the tracked
OpenAPI contract exactly matches the isolated fresh export. No release or
production-state change is claimed.
