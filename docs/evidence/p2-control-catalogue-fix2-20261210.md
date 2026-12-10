# P2 independent-verifier fix 2 — committed provisioning recovery and G5.5

Scope: bounded local implementation and diagnostic verification. This is not a
canonical full-suite receipt, code-convergence decision, release approval,
activation, deployment or hosted-school success. Full backend, portal and
Flutter suites are NOT RUN (orchestrator).

## Authority, traceability and decisions taken

The CTO's fix-2 instruction explicitly requires identical-intent,
identical-input post-commit recovery under a fresh matching operation-bound
proof. This is already normative in `INV-AUTHZ-130` at
`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:16535-16543` and follows
the `INTENT_ID` / `ZERO_OR_ONE` contract. The five retained feature-39 controls
remain deny-only under Amendment 4 OD-RUNTIME-4 (`:171-174` of
`docs/architecture/ADR/ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.draft.md`).
No specification, boot-policy, release-profile or admission authority was
changed.

Decisions taken within that authorization:

- Replace the unconditional existing-tenant refusal at provisioning ingress and
  bound-proof issuance with a shared first-school-or-recorded-recovery
  predicate. After bootstrap, that predicate requires this platform operator's
  previously consumed and revoked lifecycle binding with the identical
  operation/intent key and exact semantic-input digest. Consumption of the
  original binding was transactional with the committed aggregate; issuance or
  revocation alone is not a recovery receipt. Historical expiry is not current
  authority: a separate fresh proof must still satisfy the live session, factor,
  purpose, grant, generation, epoch, binding and validity predicates.
- Pass the requested binding into the production issuance callback so it cannot
  decide recovery by tenant count alone. General lifecycle elevation still
  excludes bound provisioning proofs. No new client input or API field exists.
- On the service's matching COMMITTED replay branches, transactionally consume
  the fresh proof and append its control-plane audit fact before returning the
  recorded view. The recovery transaction never writes an aggregate or sends
  another invitation. The original aggregate transaction still takes its
  advisory lock and refuses any nonempty tenant store.
- Reuse existing discovered test files. No new test file, migration, script,
  registry entry, floor, baseline, exception or ratchet adjustment is needed.
- Preserve the inherited SEC-089 exception and unrelated test casts as
  instructed by the CTO. Conformance claims below concern this task's own diff.

The earlier evidence note's blanket statement that any existing tenant closes
provisioning is superseded by this exact recorded-recovery exception. A
different intent or semantic input does not acquire second-school authority.

## Test-first reproductions

All Jest invocations ran from `backend/`, with the prepared tslib `NODE_PATH`,
explicit `--runTestsByPath` arguments and `--maxWorkers=2`.

1. Added the HTTP admit -> model committed tenant -> freshly elevate ->
   identical retry probe before changing production code. The original route
   guard failed:
   `VERIFIER_RECOVERY first=201 fresh_same_intent=403 handler_calls=1`. Its file
   alone returned `Tests:       1 failed, 23 passed, 24 total` and
   `B1_HTTP_RED_EXIT=1`.
2. Added the real-service recovery-spend probe before implementation. Its file
   alone observed null consumed/revoked timestamps instead of dates and returned
   `Tests:       1 failed, 18 passed, 19 total` and `B1_SERVICE_RED_EXIT=1`.
3. Added production runtime issuance and ceremony binding-forwarding assertions
   before fixing those paths. Their isolated files returned
   `B1_ISSUANCE_RED_EXIT=1` and `B1_BINDING_FORWARD_RED_EXIT=1`.
4. Ran the unchanged G5.5 file alone before correcting its stale expectations:
   `Tests:       2 failed, 4 passed, 6 total` and `B2_G55_RED_EXIT=1`. It
   expected 3114 non-catalogued bindings but measured 3105, and expected `DEFER`
   for `GET /api/v1/release-control/receipts` but received the required
   `404 RELEASE.OPERATION.DISABLED`.

## Existing assertions corrected (before -> after)

`backend/src/common/guards/release-operation-disabled.census.G5.5.spec.ts:54`:
typed census 117 -> 126; consequently the non-catalogued census assertion at
`:192` shrinks from 3114 -> 3105. The compiled total stays 3233 and probe count
stays 2. No unmapped set or baseline grows.

The same file's typed-route outcome assertion at `:204-206` formerly required
all typed routes, including retained receipts, to DEFER. It now requires all
five explicit retained feature-39 bindings to answer
`404 RELEASE.OPERATION.DISABLED`; other typed routes still DEFER. The exact
five-binding set is asserted, and the deferred count is 121. Generic-sync,
emergency-disable, whole-graph, global-guard-order and probe assertions remain.

The initial combined green attempt caught an incorrectly transcribed retained
route list; the list was corrected against the actual catalogue, not by changing
production authority. The corrected G5.5 file alone returned
`Tests:       6 passed, 6 total` and `B2_G55_GREEN_EXIT=0`.

## Mutation proofs and restored executions

These were intentional production-code mutations after the positive tests
passed, not the ordinary red regressions above. Every mutation was restored
through a patch before final validation.

- Disabled recorded recovery in the shared predicate. Both the HTTP recovery
  probe and production issuance assertion failed. Each failing file was rerun
  alone: `MUTATION_B1_ALONE_EXIT=1 EXPECTED=1`. The HTTP file reported
  `Tests:       1 failed, 27 passed, 28 total`.
- Removed recovery proof spending. The real-service file alone failed its
  consumed/revoked assertion:
  `MUTATION_B1_RECOVERY_SPEND_REMOVED_EXIT=1 EXPECTED=1` and
  `Tests:       1 failed, 18 passed, 19 total`.
- Removed the compiled catalogue's deny-only predicate. G5.5 alone failed
  because retained receipts incorrectly DEFERRED:
  `MUTATION_B2_DENY_ONLY_REMOVED_EXIT=1 EXPECTED=1` and
  `Tests:       1 failed, 5 passed, 6 total`.

Restored affected-module run: 61 explicitly named files, comprising all 17
`domain-persistence` files, all 26 `release-catalogue` files and 18 neighboring
auth/elevation/guard files. It returned `Test Suites: 61 passed, 61 total`,
`Tests:       805 passed, 805 total` and
`FIX2_RESTORED_AFFECTED_MODULES_EXIT=0`.

Final six-file focused run (HTTP, real provisioning, FR-013 recovery, runtime
issuance, release-control elevation and G5.5) returned:

- `VERIFIER_RECOVERY first=201 fresh_same_intent=201 handler_calls=2`
- `Test Suites: 6 passed, 6 total`
- `Tests:       118 passed, 118 total`
- `FIX2_FINAL_RESTORED_JEST_EXIT=0`

The HTTP fixture also refuses every semantic-field substitution and a
replacement intent even under a freshly matching substituted proof, and refuses
missing, wrong-purpose, expired and replayed proofs. The valid recovery consumes
its fresh proof and a subsequent replay is refused. The real-service probe
returns the same view, preserves all aggregate/invitation/audit counts and
delivery count, and refuses reuse of the recovery proof.

## Other executed checks and self-check

Each listed check returned exit code 0 in this session:

- Backend build-config type checking with 8192 MB heap, `nice -n 10`, background
  execution and a 1800-second timeout: `B1_B2_TYPECHECK_EXIT=0` (followed by the
  tool-reported log path). This is not a canonical backend verification receipt.
- `node scripts/check-openapi-freshness.mjs`:
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`. No
  controller, DTO, generated projection or wire contract was edited.
- `node scripts/check-openapi-breaking.mjs`:
  `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`.
- `node scripts/check-openapi-response-schemas.mjs`:
  `PASS: 3197 operations / 3148 success responses; 1360 schema omissions (exact baseline sealed)`.
- `node scripts/check-spec-traceability.mjs`:
  `spec traceability: 461 clauses, 107 gates, 446 mechanical, 13 PROCESS, 0 UNENFORCED, 459 falsifiable / 0 not, 459 justified`.
- `node scripts/check-tenancy-invariants.mjs`,
  `node scripts/check-behavioural-proofs.mjs`,
  `node scripts/check-ratchet-maintenance-policy.mjs`,
  `node scripts/check-gate-floors.mjs`, and
  `node --test --test-concurrency=2 scripts/r122-verification-wiring.test.mjs`
  each returned `GATE_EXIT=0`; wiring executed 48 tests with zero failures.
- `node scripts/check-release-catalogue.mjs`:
  `release-catalogue: entries=133 failures=0 catalogue_unmapped_binding_total=3101 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)`.
  Its inventory differs from G5.5's compiled-graph census; neither grew.
- Prettier on changed TypeScript and ESLint with the backend config, no rule
  suppressions: `FIX2_FINAL_ESLINT_EXIT=0`.
- `git diff --check` returned 0.
- `gitleaks detect --log-opts="origin/dev..HEAD" --redact --no-banner`:
  `FIX2_GITLEAKS_PRECOMMIT_EXIT=0`.

The requested self-check ran. A full captured Git diff (not its truncated tool
preview) measured `SELF_CHECK_TASK_PROHIBITED_ADDITIONS=0` and
`SELF_CHECK_INHERITED_PROHIBITED_ADDITIONS=48`. The earlier preview-based
inherited count was discarded and recomputed from the complete subprocess
output. `TASK_OPENAPI_EXCEPTIONS_CHANGED=false`,
`SELF_CHECK_INVARIANT_REMOVED_LINES=0` and
`SELF_CHECK_NEW_DISCOVERABLE_TEST_FILES=0` were also observed. The only changed
service is 200 lines against its 200-line cap. No invariant specification was
reformatted and no existing migration was edited.

Same-shape sweep: the shared existing-tenant check now covers provisioning
ingress and runtime bound-proof issuance. Both matching COMMITTED service-return
branches spend fresh recovery elevation. The aggregate transaction's
nonempty-tenant fence remains intact. General lifecycle proof verification
remains unchanged and the neighboring RecentReauthGuard and tenancy lifecycle
adapter suites passed. The five retained release-control outcomes are explicitly
covered by G5.5. No remaining same-shape site requiring this recovery exception
was identified.

Proof limits: isolated HTTP/service predicate-aware fixtures are diagnostic
local proof, not whole-chain PostgreSQL concurrency or real provider ceremony
evidence. No full backend/portal/Flutter suite was run; those remain for the
orchestrator. No live service, deployment, migration application, GitHub write
or push was used.
