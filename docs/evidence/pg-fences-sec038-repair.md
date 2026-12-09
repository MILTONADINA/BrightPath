# SEC-038: settlement effect-time fence repair

Scope: synthetic admission for BP-FIN-MANUAL-SETTLEMENT-001, on the existing
feature/p100-pg-fences-20261207 branch. This is component verification, not
production activation, a signed release profile, canonical backend coverage,
G2.6/G3.3 closure or a change to the lifecycle ledger.

## Requirement and implementation

The CTO ruling in this job authorizes the production repair and defines the
restricted-tenant boundary. INV-MONEY-026 now states the general contract:
revalidate admission in the transaction that commits a money effect; restriction
refuses new effects and reconciliation writes, while prior facts remain durable
and finance reads require their own authorized boundary.

The settlement transaction calls fenceFinanceEffect before learner/payer checks
and all settlement, collection and audit inserts. Its three terms are:

- Tenant row SHARE lock, conflicting with lifecycle transitions' UPDATE lock,
  followed by current tenant status and lifecycle-boundary evaluation.
- Tenant/principal generation SHARE locks and comparison with the server-only
  admission snapshot. An absent row is generation zero. INSERT ON CONFLICT DO
  NOTHING creates a lockable generation-one baseline; only a row inserted by
  this transaction is interpreted as its prior zero for comparison. A competing
  first revocation either wins the insert and makes the comparison stale, or
  waits for the effect transaction to finish. This initialization can require a
  fresh admission for subsequent work; same-intent replay remains unchanged.
- The existing per-school grant advisory lock shared with role-grant writers,
  bounded grant-row SHARE locks, a school row SHARE lock and the existing
  current capability resolver. Grant-row locks also cover generic grant
  status/window updates (backend/src/auth/principal-grant.store.ts:226); a row
  lock alone would not fence append-only role revocations.

The direct admission guard and the legacy payment-alias delegation capture the
snapshot before capability resolution. The snapshot is server-only, not an API
DTO field, and does not enter the semantic request digest. Previously committed
same-intent facts replay without a new effect.

## Executed defect reproduction and early GREEN

Commands were run in this session, not inherited from the verifier.

Command: node scripts/run-pg-effect-fences.mjs

Original RED, process exit 1:

    PG_FENCES_RESULT exit=1 passed=2 failed=3 total=5 skipped=0 todo=0

After adding the missing-stamp regression, still before production repair,
process exit 1:

    PG_FENCES_RESULT exit=1 passed=2 failed=4 total=6 skipped=0 todo=0

After the production fence, process exit 0:

    PG_FENCES_RESULT exit=0 passed=6 failed=0 total=6 skipped=0 todo=0

Expanded generation-zero and transaction-lifetime lock proof, process exit 0:

    PG_FENCES_RESULT exit=0 passed=11 failed=0 total=11 skipped=0 todo=0

The lock cases use the production helper in a real held transaction; an
independent observer checks PostgreSQL pg_blocking_pids, then all three real
revocation paths complete after release. These complement (not replace) the
three controller/guard/settlement-service race probes.

One earlier expanded run failed two new lock cases with:

    PrismaClientKnownRequestError: Transaction API error: Unable to start a transaction in the given time.

The test observer is now connected before the held transaction starts and that
test-owned transaction has an explicit acquisition/lifetime budget. No
production timeout, assertion, security floor or old preservation case was
weakened.

The legacy snapshot regression was separately RED before repairing delegation:

    Tests:       1 failed, 22 passed, 23 total
    PG_FENCES_LEGACY_RED_CONFIGURED exit=1

## Restricted-tenant read/write boundary: remaining follow-up

The existing preservation probe was preserved, including its denial assertion:

    PG_FENCES_PRESERVATION committed_fact=durable ordinary_read=denied retained_reconciliation=NOT_PROVEN

The service read proves durability only. The ordinary HTTP read is still denied
by LifecycleBoundaryGuard:
backend/src/tenancy-lifecycle/lifecycle-boundary.guard.ts:157 and :193. The
settlement GET is not separately marked/authorized as a retained finance read:
backend/src/finance-adjustments/finance-settlements.controller.ts:63. The
default retained policy and grants deny, at
backend/src/tenancy-lifecycle/lifecycle-boundary.guard.ts:106 and :107.
Follow-up: separate an authorized finance READ boundary from reconciliation
WRITE authority; do not label the current denial a retained-read proof or build
a reconciliation feature in this patch. New settlement writes are fenced here;
other reconciliation writes remain inventoried below.

## Sibling finance effect sweep (activation debt, not closure)

The following are source-bound follow-ups to INV-MONEY-026. Existing finance
writer/headroom locks are not called admission fences: their key is
brightpath:finance:<tenant>
(backend/src/finance/finance-exact-relation-guard.helper.ts:29), whereas
restrictions lock the tenant row, principal revocations bump generation rows and
grant revocations take access-role-grants:<tenant>:<school>. A writer lock alone
does not establish the three admission terms. These paths were not silently
admitted by this synthetic one-operation profile.

| Category/path                                             | Effect boundary / disposition                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Manual settlement and delegated payment aliases           | Repaired: backend/src/finance-adjustments/finance-settlements.service.ts:69; aliases reach it at backend/src/finance/legacy-settlement-delegation.service.ts:141.                                                                                                                                                                                                                                                                         |
| Old direct payment insertion                              | Follow-up: backend/src/finance/manual-payment-create.helper.ts:159; exposed payment record routes delegate to the fenced settlement instead (finance-legacy-writers.inventory.ts:62).                                                                                                                                                                                                                                                     |
| Old payment reconciliation                                | Follow-up: backend/src/finance/payments-write.service.ts:76 and payment-reconcile-write.helper.ts:118; ordinary route is DISABLED in finance-legacy-writers.inventory.ts:83.                                                                                                                                                                                                                                                              |
| Ledger refunds request/decision                           | Follow-up: backend/src/finance-adjustments/finance-refunds-ledger.service.ts:82 and :144. Same-headroom locking and distinct approver are preserved, not relabelled as authority fences.                                                                                                                                                                                                                                                  |
| Legacy refund workflow                                    | Follow-up call paths: backend/src/finance/refunds-workflow.service.ts:18, :35, :54. The current refund routes delegate to the ledger contract; delete/provider refund remain disabled per finance-legacy-writers.inventory.ts:116.                                                                                                                                                                                                        |
| Ledger reversals request/decision                         | Follow-up: backend/src/finance-collection/ledger/ledger-reversal.service.ts:67 and :129.                                                                                                                                                                                                                                                                                                                                                  |
| Old payment reversal request/decision                     | Follow-up: backend/src/finance/payment-reversal.service.ts:20 and :59.                                                                                                                                                                                                                                                                                                                                                                    |
| Corrections prepare/decision                              | Follow-up: backend/src/finance-adjustments/finance-corrections.service.ts:70, :143 and finance-corrections-decide.helper.ts:65.                                                                                                                                                                                                                                                                                                           |
| Credit request/decision                                   | Follow-up: backend/src/finance-collection/ledger/ledger-credit.service.ts:61 and :127.                                                                                                                                                                                                                                                                                                                                                    |
| Allocation / legacy reconciliation delegation             | Follow-up: backend/src/finance-collection/ledger/ledger-allocation.service.ts:57. This is a WRITE and must not become retained finance-read authority.                                                                                                                                                                                                                                                                                    |
| Payroll bank export                                       | Follow-up: backend/src/staff/payroll/payroll-export.service.ts:87-131 and payroll-run-persist.helper.ts:394. Capability/current approval and run revision are not tenant/principal/grant fences.                                                                                                                                                                                                                                          |
| Provider callback intake/apply                            | Follow-up: backend/src/finance-collection/provider/provider-callback.service.ts:101-172. Authenticated evidence retention must be separated from new recognition effects; this patch does not discard captured provider facts.                                                                                                                                                                                                            |
| Provider settlement recognition                           | Follow-up: backend/src/finance-collection/provider/provider-settlement.service.ts:72-90.                                                                                                                                                                                                                                                                                                                                                  |
| Provider reserve/dispatch/reconcile and provider reversal | Follow-up: backend/src/finance-collection/provider/provider-intent-reserve.helper.ts:46; provider-intent-dispatch.helper.ts:26/:65/:149; provider-reconcile.service.ts:95; ledger/ledger-provider-reversal.seam.ts:110.                                                                                                                                                                                                                   |
| Waivers, disputes and obligation batches                  | Follow-up: backend/src/finance-collection/finance-waiver.service.ts:54/:114; finance-dispute.service.ts:50/:116; obligations/finance-obligation-batch-write.helper.ts:207/:230.                                                                                                                                                                                                                                                           |
| Other finance configuration/aid/plan effects              | Follow-up transaction sites: backend/src/finance-adjustments/finance-policies.service.ts:47/:96/:153; aid-intake.service.ts:78/:128; aid-appeals.service.ts:46/:110; aid-awards.service.ts:52/:136; aid-award-sponsorships.service.ts:49/:104; finance-plan-agreements.service.ts:131; finance-plan-referrals.service.ts:78/:126; finance-exports.service.ts:53/:119/:145. These are listed, not claimed GREEN for effect-time authority. |

A broader per-enabled-operation proof and the retained finance read boundary
remain engineering follow-ups before G2.6/G3.3 closure. Production profile
signature remains an owner step, not a prerequisite to this synthetic proof.

## Fixture preservation

Existing finance-adjustments row fixtures now provide legitimate generation,
current grant, school and lifecycle delegates; the manual-ledger fixture
provides the same rather than mocking out the fence. Existing assertions remain.
Exact legacy delegation principal assertions are strengthened to include the
server snapshot; tenant/school/actor/operation/body assertions remain unchanged.

## Final verification and mutations

The historical verifier RED JSON is kept unchanged at its original path. The
runner now writes ignored backend/test-results artifacts, so gate [17] does not
dirty tracked evidence. The owned effect suite is wired into
scripts/run-r124-finance-postgres-regression.sh; no full gate [17] or canonical
backend receipt is claimed by this component run.

Additional grant-row serialization regression, before adding grant-row locks:

Command: node scripts/run-pg-effect-fences.mjs (process exit 1)

    PG_FENCES_RESULT exit=1 passed=11 failed=1 total=12 skipped=0 todo=0
    PG_FENCES_GRANT_ROW_RED exit=1

The first expanded GREEN after adding those locks (process exit 0):

    PG_FENCES_RESULT exit=0 passed=12 failed=0 total=12 skipped=0 todo=0
    PG_FENCES_GREEN_COMPLETE exit=0

Final guard-removal mutations use the complete twelve-case suite. Only the named
production call was removed for each run; the tests were not edited. Command for
each: node scripts/run-pg-effect-fences.mjs.

| Removed call     | Expected failing evidence                             | Meaning                                                                                                                     |
| ---------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| fenceTenant      | PG_FENCES_MUTATION_TENANT_FINAL exit=1 expected=1     | Canonical tenant restriction refusal is lost (generation protection still denies new money with the stale-generation code). |
| fenceGenerations | PG_FENCES_MUTATION_GENERATION_FINAL exit=1 expected=1 | Principal revocation, first generation insertion and generation-lock lifetime regress.                                      |
| fenceGrant       | PG_FENCES_MUTATION_GRANT_FINAL exit=1 expected=1      | Append-only revocation race and both append-only and row-update grant lock cases regress.                                   |

The earlier legacy-admission stamp must also survive controller argument
projection; replacing it with a newer read was separately RED before repair:

    Tests:       1 failed, 23 passed, 24 total
    PG_FENCES_LEGACY_EARLIER_STAMP_RED exit=1

The G4.4 fixture initially lacked the now-required legitimate authority (RED:
eight failures with AUTHORITY.GENERATION.STALE). It now seeds current
generations and a real school grant and uses the canonical operation id; its
assertions are unchanged. An owned-database rerun returned:

Command: node scripts/run-pg-effect-fences.mjs --ledger-regression (exit 0)

    PG_FENCES_LEDGER_RESULT exit=0 passed=8 failed=0 total=8 skipped=0 todo=0

Other executed checks:

- Backend typecheck (NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p
  tsconfig.build.json --noEmit): PG_FENCES_TYPECHECK_FINAL exit=0.
- node scripts/check-openapi-freshness.mjs: PASS: backend/openapi.json exactly
  matches a fresh deterministic export PG_FENCES_OPENAPI_FRESHNESS exit=0
- node scripts/check-openapi-breaking.mjs: PASS: openapi backward compatible
  (1407 released paths, 1740 operations, 869 reviewed exception(s))
  PG_FENCES_OPENAPI_BREAKING exit=0
- node scripts/check-openapi-response-schemas.mjs: PASS: 3196 operations / 3146
  success responses; 1361 schema omissions (exact baseline sealed)
  PG_FENCES_OPENAPI_RESPONSES exit=0
- node scripts/check-spec-traceability.mjs: PG_FENCES_SPEC_FINAL exit=0.
- python3 scripts/code-quality-subgates.py god-files: PASS: 8161 source files
  scanned with four per-tree floors PG_FENCES_GOD_FILES exit=0
- node scripts/run-pg-effect-fences.mjs --selftest and bash -n
  scripts/run-r124-finance-postgres-regression.sh: PG_FENCES_RUNNER_CHECKS
  selftest_exit=0 shell_syntax_exit=0
- bash scripts/run-r124-finance-postgres-regression.sh --selftest: PASS:
  PostgreSQL regression runner selftest (25 mutation cases)
  PG_FENCES_GATE17_SELFTEST exit=0

Retained JSONs distinguish failure evidence from GREEN:
pg-fences-sec038-jest.json and pg-fences-sec038-mutation-tenant.json preserve
the preliminary eleven-case tenant mutation; pg-fences-sec038-ledger-jest.json
preserves the eight-case fixture RED. pg-fences-sec038-green.json and
pg-fences-sec038-ledger-green.json are passing reports. These are not canonical
coverage or release receipts.

All guards restored, then fresh processes executed the final checks:

- node scripts/run-pg-effect-fences.mjs:

      PG_FENCES_RESULT exit=0 passed=12 failed=0 total=12 skipped=0 todo=0
      PG_FENCES_RESTORED_GREEN exit=0

- node scripts/run-pg-effect-fences.mjs --ledger-regression:

      PG_FENCES_LEDGER_RESULT exit=0 passed=8 failed=0 total=8 skipped=0 todo=0
      PG_FENCES_LEDGER_RESTORED_GREEN exit=0

- From backend, with the prepared tslib NODE_PATH and
  NODE_OPTIONS=--max-old-space-size=8192: npx jest --runTestsByPath
  `src/finance-adjustments/*.spec.ts` `src/finance-adjustments/rows/*.spec.ts`
  src/finance-collection/ledger/manual-settlement-ledger.fr-022.spec.ts
  src/finance/legacy-settlement-delegation.service.spec.ts
  src/finance/legacy-payment-route-delegation.spec.ts
  src/tenancy-lifecycle/v1-effect-fence.G2-6.spec.ts --maxWorkers=3
  --colors=false

      Test Suites: 75 passed, 75 total
      Tests:       471 passed, 471 total
      PG_FENCES_MODULE_RESTORED exit=0

- Changed backend TypeScript files, after Prettier, using npx eslint
  --max-warnings=0 with the explicit paths in the command log:

      PG_FENCES_ESLINT_RESTORED exit=0

- node scripts/check-tenancy-invariants.mjs:

      PG_FENCES_TENANCY_FINAL exit=0

Completion is bounded implementation/component verification. The retained
finance read boundary and the enumerated sibling effect paths above remain
follow-ups; no G2.6/G3.3, canonical coverage, release or live closure is
claimed.
