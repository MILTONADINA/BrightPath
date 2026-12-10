# PR #867 / batch 68 sibling patrol — 2026-12-09

This is the current patrol section. The batch-65 and batch-58–60 reports below
are preserved history, not results re-credited to this session. The CTO note
limits this run to PR #867, merge
`2e456586982a3d591b2623a23ca203b8b59878e3`, not the original batch-60 brief.

## Provenance, scope and authority

- Execution began on `test/regression-review-b60-20261207` at `33d91f6398`.
  This is an older checkout, NOT the batch-68 application tree. The initial
  status already contained three untracked B67 lab-test/support files and
  sixteen B67 evidence files. They are left untouched and out of this commit.
- Reviewed `git log --oneline 90e4486ce5..HEAD` for continuation context and
  `git log --oneline 2e45658698^1..2e45658698^2` for the actual assignment.
  The latter has thirteen commits. Per-commit command receipts are in
  `b68-patrol-merge-review.json`. Three large tool results were truncated;
  they are retained as excerpts, NOT represented as complete patches. Final
  production diffs were separately read in bounded groups, including budget
  admission/release, ceremony issuance/claim/retirement, finance reservation/
  charge/capture, release-control context/admission and build-guard wiring.
- The fourteen directly reviewed source/support files in
  `b68-patrol-source-binding.json` are byte-identical to the merge, verified
  again by `node docs/evidence/b68-patrol-verify.mjs`. They include both
  candidate units, their callers, legacy store semantics and containment
  register/provider contract. This is NOT a whole transitive-tree equivalence
  claim. The changed budget method is independently mocked in the legacy
  completion test; its new implementation is not tested on this old checkout.
- Requirements read: the worker prompt; the external adversarial-loop plan
  (including part 1 steps 5–8), tracker and findings ledger, read-only;
  root/backend rules, workflow authority/verification sections, the backend
  verification battery and INV-VERIFY-013. Applicable merged clauses are
  INV-MONEY-043 and INV-SEC-165. No product fix, migration, provider call,
  production action, shared stack, canonical runner or whole backend suite
  is part of this review.
- Candidates are recorded locally in `b68-patrol-candidates.json`, with no
  newly allocated SEC IDs. External ledger/tracker edits are prohibited by
  the brief. The explicit one-commit/current-branch instruction is followed;
  the CTO's requested per-sibling branch split and ledger import are left to
  the orchestrator, rather than moving or rewriting this inherited branch.

## Defect shapes and bounded sibling sweep

Local discovery receipts are in `b68-patrol-searches.json`. The reproducible
read-only Git-object sweep is `python3 docs/evidence/b68-patrol-target-sweep.py`;
`b68-patrol-target-searches.json` retains each regex, exact hit count and first
ten sample hits (explicitly marked truncated where applicable). It reads
`backend/src` at the merge and excludes named test/support filename patterns.
Its corpus count is a discovery count, not a proof of production classification
or exhaustive security review. Search hits alone are not findings.

| Merged fix | Shape of defect | Sibling call paths actually compared / disposition |
| --- | --- | --- |
| `efa6e4ceef` / SEC-075, login budgets | Charging a wide shared budget for narrow refusals lets one source deny unrelated sign-ins; charging successful logins similarly spends failure headroom. | Read merged global LoginBudgetGuard/charge helper, PasswordLoginBudgetGuard/ordered charges, request-ledger give-back and BFF release interceptor. Searched `chargeOrdered`, `budgets.charge`, `releaseCharges`, credential writers and controller login routes. The BFF credential route has the interceptor; `auth/session/login` is authenticated audit tracking, not a second password grant; the internal hook is unconditionally ceremony-disabled. No additional reproduced login-budget sibling. |
| `efa6e4ceef` / account and mail budgets | Address-only guessing limits admit distributed account attacks, while recovery requests can invalidate the mailbox owner's still-live links or flood mail. | Compared familiar-address marker/read, unfamiliar rolling ceiling, boot rate ordering, legacy RecoveryService charge order and both stores' issue paths. The merged BFF store preserves under-bound live links and caps account-wide issuance. Legacy completion is separately reproduced as B68-C2; same-link replay remains U2 below. No mail/provider traffic exercised. |
| `efa6e4ceef` / lockout facts | Attacker-controlled identifier variation creates unbounded persistent denial facts instead of a bounded fact per scope/window. | Read recordLockoutEvent, its address/account/global dedupe, keyed detail writer and request-ledger paths. Searched `recordLockoutEvent`, `writeControlAudit` and measurement-id consumers. No additional reproduced fact-amplification sibling; no retention/volume or database proof claimed. |
| `efa6e4ceef` / AE-U2, AE-02 | Interceptor-only observation misses guard refusals, and per-route meters miss a principal spreading enumeration across routes. | Read merged global refusal filter hook, principal aggregate throttler and enumeration interceptor/rolling counter. Compared the separate global budget guard. Guard-origin enumeration refusal coverage is U1, not a claimed PASS. |
| `efa6e4ceef`, `ac5eca912d` / AE-03 | A bounded first audience page is mistaken for the complete set, silently dropping later recipients. | Read merged teacher parent page query, tenant-bound guardian relation, controller/service propagation and complete internal getClassParents/getParentsByIds joins; compared TeacherClassesService roster/enrollment caps and their ownership gate. The roster caps are U4; no new audience sibling is reproduced. Portal changes were read in commit excerpts but not modified or executed, consistent with backend/docs-only scope. |
| `ad855cb741` / release control | An authority adapter installed without verified boot/target context or signed owner acceptance could widen a release from request or environment facts. | Read merged bootControlContext, runtimeControlAuthority, releaseControlRuntimeRefusal, closed operator-session adapter and provider wiring. Searched their constructors/callers across target backend blobs. Only the runtime-gated provider factory installs the adapter; its operator source remains absent. No additional reproduced control-authority sibling; no owner acceptance or release state changed. |
| `0e1b53198e` / B65-C1 | A generic bill write authors collected totals without a recorded collection and transactional audit custody. | Compared merged boarding create/update assertion and BoardingExeatService caller with financial generic invoice PATCH and finance invoice DTO/helper writes. The financial PATCH now explicitly rejects amount_paid. No new generic collection-write sibling reproduced. |
| `0e1b53198e`, `6e61c97317` / SEC-076/079 | A local total-minus-paid equation omits aid/ledger commitments, reserving or charging value the obligation no longer owes. | Read merged shared chargeable balance, gateway locked/unlocked contexts, pending initiation/resume, provider-operation reservations, write-off headroom, fee-capture quarantine and record-payment finalization. Compared the distinct feature-19 provider_intents load/reserve/audit path: B68-C1. Reminder/reconciliation presentation or finalizer questions remain U3, not additional confirmed charges. |
| `26c57ca883` | Moving a controller leaves stale route/SDK/catalogue bindings or omits a throttle dependency. | Read the catalogue source relocation and final controller/module wiring. This is verification repair accompanying the parent route split, not evidence of another backend authorization hole. No freshness/census gate was run or credited. |
| `b437e5ee53` | A success-budget test can pass without asserting each sign-in actually succeeded. | Reviewed fixture/assertion repair; new regressions assert observable money/provider outcomes and keep control assertions. No new runtime path introduced. |
| `ab7d36bf24`, `7fcfbc036e`, `d83cde46a8` | A bounded live-link scan can fail to retire excess when its cap is smaller than the accepted issue limit. | Read each retirement change and final oldest-first take/retirement arithmetic; compared legacy store issuance and BFF sibling claim/retirement. The ledger already records excessive configured scan size as SEC-083: do not allocate a duplicate. No new scan-bound finding reproduced. |
| `ad7c5bd97c`, `5421f7b5b8` | A generated digest or casted test fixture can drift from the reviewed contract and hide a build/type failure. | Projection/fixture maintenance, not another backend product security fix. Generated code was not edited; focused strict typecheck and lint of this run's tests are recorded below. |
| `859bb9a8cc` | A build verifier resolves outside the backend-only context and therefore cannot protect a hermetic image build. | Read verifier guard relocation and INV-VERIFY-138 contract; compared the backend script entry point with its repository wrapper. No additional backend/src runtime defect inferred, and no image/hermetic-build PASS claimed. |

## Reproduced local ledger candidates

### B68-C1 — separate provider_intents reservation remains aid-blind (contained)

- Site: `backend/src/finance-collection/provider/provider-intent-ledger.helper.ts:84–97`;
  real reservation/audit caller `provider-intent-reserve.helper.ts:58–96`.
- Shape: total minus recorded paid minus applied waivers minus local provider
  holds is not the shared aid-aware obligation headroom. Parent fixes:
  SEC-076/079, `0e1b53198e` / `6e61c97317`; INV-MONEY-043 class sweep.
- Test: `backend/src/finance-collection/provider/b68-review-provider-intent-aid-headroom.spec.ts`.
  Three red assertions show 100.00 computed/reserved after 80.00 committed
  aid against 100.00, and a reservation write despite full aid coverage.
  Three controls cover paid/waiver/hold subtraction, explicit sibling-school
  refusal and the empty shipped operation register. The invoice double
  checks id/tenant only; this is not a full relation-predicate security proof.
- Final red command output: `    Received: "100.00"` and
  `    +   "writes": 1,`. Verifier output:
  `B68-C1: aid-blind provider-intent unit reproduced; 3 expected failures, 3 controls passed; shipped register empty`.
- Containment: synthetic admission is supplied directly to the real reserve
  unit. The production operation register is empty. This does not prove an
  enabled provider charge, actual database overcommit, race or live High.
  Deduplicate/import under SEC-076/079 as appropriate.

### B68-C2 — legacy recovery/setup still permits overlapping sibling completion

- Site: `backend/src/auth-ceremonies/recovery-completion.service.ts:96–112,128–135`;
  store issuance/claim semantics at `auth-ceremony.store.ts:36–58,103–110`.
- Shape: an artifact-local claim is not account-purpose exclusivity before
  password-provider I/O. Parent fix `ac5eca912d`; INV-SEC-165. This is the
  older auth_ceremonies path, not a failed retest of fixed bff_ceremony_links.
- Test: `backend/src/auth-ceremonies/b68-review-legacy-sibling-completion.spec.ts`.
  The real service runs over the existing module MemoryCeremonyStore and
  SandboxProvider. After the first completion reaches a deterministic provider
  barrier, issuance creates another link without superseding the claimed row;
  its completion enters the provider too. Recovery and setup each fail the
  one-provider-call assertion. The barrier is always released in finally.
  Different-account concurrency, different-intent same-artifact refusal and
  completed exact-intent replay are the three passing controls.
- Final red output: `    +   "providerCalls": 2,` and
  `    +   "sibling": "completed",`. Verifier output:
  `B68-C2: legacy recovery and setup units admit overlapping provider calls; 2 expected failures, 3 controls passed; provider doubled`.
- Limits: store behavior is the existing in-memory SQL-semantic double, not a
  real PostgreSQL concurrency execution. Budgets are independently admitted.
  The default legacy provider binding is UnavailableIdentityProvider. No HTTP
  profile admission, real credential overwrite or live severity is asserted.

## UNCONFIRMED questions and non-closure

- U1 — `common/security-signals/enumeration-signal.interceptor.ts` at the merge
  observes downstream HttpException misses, while guards run before it.
  Tried: read the global filter/guard/interceptor wiring and compare the fixed
  429 refusal-log path. No exact-merge HTTP guard-denial signal test was built;
  guard-origin 403/404 enumeration coverage remains UNCONFIRMED.
- U2 — same-artifact, same-intent overlapping credential completions. Tried:
  compare legacy replay and the merged BFF claim's same-intent CAS arm with the
  new sibling exclusion (which explicitly excludes this link's id). No
  exact-merge BFF provider-overlap test was run. Do not generalize B68-C2 to
  the patched store or claim that exact-intent concurrency is secured.
- U3 — reminder delivery and manual reconciliation retain legacy-balance
  calculations in some preflight/message code. Tried: read reminder claim/
  balance rendering, validateReconcileAmount and the merged shared-headroom
  finalizers/capture checks. No aid-aware dunning or real commit/rollback
  reproducer was built; neither an over-charge nor a new ledger failure is
  confirmed there.
- U4 — TeacherClassesService class-roster/enrollment reads have fixed takes.
  Tried: read their class-ownership gate and compare complete parent-audience
  joins. No proof that these caller contracts promise a complete roster, nor
  a downstream failing audience test, was produced. A cap alone is not a
  security finding; completeness remains UNCONFIRMED, not a PASS.

## Commands and verification receipts

All companion names below are relative to `docs/evidence/`. Each TXT receipt
records command, cwd, output and exit code. Test processes clear inherited
application environment and use the documented installed tslib NODE_PATH.
Jest always has `--maxWorkers=3` and an explicit suite list.

- `b68-patrol-red-final.txt`: expected exit 1,
  `Test Suites: 2 failed, 2 total` and
  `Tests:       5 failed, 6 passed, 11 total`; no pending/setup failures in the
  JSON results. These tests deliberately remain red; this is not suite PASS.
- `b68-patrol-lint-verified.txt`: scoped eslint, exit 0,
  `B68_ESLINT_PASS: two review specs, zero warnings`.
- `b68-patrol-typecheck-verified.txt`: narrow no-emit test config, exit 0,
  `B68_TYPECHECK_PASS: two review specs and imported production paths`.
  Neither this check nor transpile-only Jest is a production build.
- `b68-patrol-preservation.txt`: four adjacent existing suites, exit 0,
  `Test Suites: 4 passed, 4 total` and `Tests:       41 passed, 41 total`.
  Negative-case WARN output is retained. Diagnostic preservation on this
  checkout only, not canonical backend proof or batch-68 gate execution.
- `node docs/evidence/b68-patrol-verify.mjs`, exit 0, verifies exact per-candidate
  outcomes/counts, no setup failures/pending tests, fourteen source identities
  and permitted tracked scope. Output:
  `B68_EXPECTED_RED_CONFIRMED: 5 security assertions failed; 6 controls passed; zero setup errors or pending tests`.
  This verifies an expected-red review artifact, not security closure.

Unsuccessful attempts are not credited: initial provider fixture relation
matching caused NotFound setup/control failures, corrected before the final
red run; initial lint/typecheck receipts retain formatting/self-referential
fixture typing diagnostics. The first verifier wrongly expected Jest failure
message text to contain the test title; it now separately validates candidate
titles and nonempty assertion failures. No production guard was removed or
fixed, no assertion in an existing test was deleted, and no threshold or
baseline was weakened. Central full-suite/staging retest and finding closure
remain fix-lane/orchestrator responsibilities.

---

# PR #863 / batch 65 follow-up patrol — 2026-12-08

This section is the current patrol deliverable. The original batch-58–60 report
below is preserved as historical work, not re-executed or credited by this run.
The CTO continuation narrows this patrol to fixes introduced by PR #863 at
`53b0e7047607585c6148363c22f7169f61ea6f30`.

## Current provenance and evidence limits

- Starting checkout: clean `test/regression-review-b60-20261207` at
  `a634c8accdf2206dfa2b30511b3a39d1c9e3259e`. Existing commits `c255d46d4a`
  and `a634c8accd`, their tests and prior evidence were read and preserved.
- The checkout is not the batch-65 merge tree. This review reads that merge's
  Git objects without switching, merging or copying production source. The
  actual units tested and their directly relevant DTO/scope/money/policy files
  are byte-identical to that merge: 14 files are checked in
  `b65-patrol-source-binding.txt` and independently by
  `node docs/evidence/b65-patrol-verify.mjs` using working-file Git hashes.
  This establishes the bounded unit findings, NOT an execution of the entire
  batch-65 application or every transitive module at its merge tree.
- Requirements read: assigned prompt, the entire external security-adversarial
  loop plan, read-only defense tracker and findings ledger, root/backend rules,
  MASTERPIECE_WORKFLOW, verification battery, INV-VERIFY-013, INV-MONEY-018,
  and PR #863's new INV-MONEY-042/043 clauses.
- The candidates below are local ledger-import candidates in
  `b65-patrol-candidates.json`, not edits to the external ledger and not new
  allocated SEC IDs. No production source, threshold, migration or external
  system is changed. No provider call, shared stack, hosted service, full backend
  suite or canonical backend runner is exercised by this patrol.
- The worker explicitly requires one commit on the current branch. The three
  sibling groups therefore have independent test files in that one commit;
  splitting them onto per-finding fix branches remains an orchestrator action
  under the CTO's branch-per-sibling note. No extra branches are manufactured.

## Defect shapes and sibling sweep

Exact merge history and runtime/security-contract patch excerpts are retained
in `b65-patrol-merge-review.json` (raw receipt encoded without altering its
patch-context whitespace); the complete commit list was also inspected
with `git log --oneline 53b0e70476^1..53b0e70476^2` and `git show --stat`.
Discovery searches are retained in `b65-patrol-searches.json` and
`b65-patrol-dispatch-search.json`: regex, root and production hit lines, with
test hits filtered out. These are discovery receipts, not exhaustive safety
proofs. Source and call-path reads determine the dispositions below.

| Merged fix | Defect shape | Sibling paths examined / disposition |
| --- | --- | --- |
| `36de6fa813` / SEC-023 | A generic invoice metadata PATCH authors collected money without a payment or transactional audit fact. | Compared `finance/invoice-update.helper.ts` plus its whitelist DTO, `financial/financial-payments.service.ts`, and boarding create/update DTO → BoardingMessController → BoardingService/BoardingExeatService → mess-bill helpers. B65-C1 reproduces unaudited collection in the boarding sibling. The finance DTO does not admit amount_paid; an arbitrary direct helper payload is not claimed as an HTTP bypass. |
| `f916817126` / SEC-026 | An award-local or legacy-only headroom equation omits other writers' obligation value, allowing the same headroom to be spent twice. | Followed new aid validation/shared computation/legacy credit finalization; compared credit-note backstop, financial record-payment credit, write-off headroom, provider reservation and gateway charge-context reads. B65-C2/C3 reproduce two separate aid-blind readers. Canonical charge initiation and the record-payment finalizer remain bounded UNCONFIRMED questions below. |
| `523eb2af0b` / SEC-027 | A prompt alias has no exact PROMPT decision, trusts school-unfiltered staff roles, or dispatches with different account/environment facts than those admitted. | Reviewed target FinancialMpesaPromptAdmissionGuard, validateMpesaCharge, dispatch resolver and current school-effective payment-role helper. Searched all initiateMpesaPayment, momo.initiate, request-to-pay and prompt decorator paths, including generic provider-operation submission/dispatch. No additional confirmed school/PROMPT-admission sibling in those inspected paths. This is not an all-backend authorization PASS. |
| `7f55ba8423` / prompt siblings | Passing only a decision ID while reloading mutable configuration permits account/environment drift between admission and provider dispatch. | Read shared bindPromptDispatchGateway and target controller/service argument propagation for canonical M-Pesa, finance MTN/Airtel and the payments Airtel alias. The target snapshots/freeze/binding cover those inspected aliases; no additional confirmed drift bypass. Generic provider dispatch uses its persisted intent tuple and current-decision revalidation, not a second gateway-config lookup. No adapter was exercised. |
| `5400c178fb` / bank-transfer fixture | A test double omits the real invoice's school/headroom inputs and does not prove the sibling's over-credit refusal. | Fixture/test repair, not another production path; shared credit finalizer and its bank-review caller were compared. No new database or bank-provider proof credited here. |
| `cda05843f1` / wiring pins | A newly added security proof is omitted from measured migration wiring/counts. | Reviewed commit metadata and gate-file changes; this is verification wiring outside the admitted backend runtime search. No additional backend defect inferred and no migration wiring PASS claimed. |
| `8a93c5dadd`, `f8bb661802` / restore declarations | A dependent migration is absent from revert-first restore notes or the declaration is not copied into its comment header. | Declaration/header-only maintenance; no backend production security shape. No migration file was edited/applied and no whole-chain migration proof claimed. |

## Reproduced ledger candidates

Each candidate is a synthetic unit/DTO-service regression kept failing. These
are not current-profile/live exploit confirmations. All source lines refer to
production files whose blob identities match the batch-65 merge.

### B65-C1 — mess bills still accept unaudited collected totals

- Sites: `backend/src/boarding/mess-bill-payment-state.ts:64,86`, through
  `backend/src/boarding/boarding-exeat.service.ts:158,173` and
  `backend/src/boarding/dto/boarding.dto.ts:537,579`.
- Shape/parent: SEC-023 / `36de6fa813`; changing a bill's collected total through
  a generic write avoids collection custody. INV-MONEY-018's transactional
  audit principle is applicable; the boarding-specific collection operation
  and refusal contract need CTO triage, not a product change in this review.
- Test: `backend/src/boarding/b65-review-mess-bill-collection.spec.ts`.
- Real ValidationPipe plus real service/helpers accept creation with 100.00 paid,
  increasing 0.00 to 100.00 and erasing 50.00 to 0.00. Synthetic payment/audit
  delegates are never invoked. Notes-only and sibling-school refusal controls
  pass. Authentication/active-profile admission are not tested.
- `b65-patrol-final-run.txt`: `    +   "amountPaid": "100.00",` and
  `    +   "refused": false,`. Verifier output:
  `B65-C1: 3 expected failing regressions; 2 controls passed`.

### B65-C2 — write-off headroom ignores committed aid (contained)

- Sites: `backend/src/record-boundaries/finance/finance-writeoff-headroom.helper.ts:120,132`;
  prepare/approve callers at `finance-writeoff-write.helper.ts:143,234`.
- Shape/parent: SEC-026 / `f916817126`; a competing reader uses total minus
  legacy paid minus its own facts, omitting aid. INV-MONEY-043 class sweep and
  BP-DEBT-WRITEOFF-001 FR-019/020 headroom contract.
- Test: `backend/src/record-boundaries/finance/b65-review-writeoff-aid-headroom.spec.ts`.
- After 80.00 aid against a 100.00 obligation, the real headroom/admissibility
  helper reports 100.00 and accepts 21.00. Aid leaves the legacy basis unchanged,
  so assertSettledBasis does not repair this omission.
- Current impact is contained: the actual profile function returns false and
  policy resolution returns null. The test deliberately exercises the dormant
  unit, not an enabled service or committed database write-off. No live high
  severity is claimed; this is an activation-conformance candidate.
- `b65-patrol-final-run.txt`: `    +   "headroom": "100.00",` and
  `    +   "refusal": null,`. Verifier output:
  `B65-C2: 1 expected failing regressions; 2 controls passed`.

### B65-C3 — provider reservations have a separate aid-blind equation

- Sites: `backend/src/finance/provider-operation-reservation.helper.ts:192,214,228`.
  Dispatch calls the reservation inside its claim transaction at
  `backend/src/finance/provider-operation-dispatch.helper.ts:193–200`.
- Shape/parent: SEC-026 / `f916817126`; PROMPT and invoice-backed MANDATE reserve
  invoice value using total minus legacy paid minus provider holds, without aid
  (or the shared ledger adjustment/allocation equation). INV-MONEY-043 class
  sweep; feature-75 FR-014 authoritative invoice entitlement.
- Test: `backend/src/finance/b65-review-provider-reservation-aid-headroom.spec.ts`.
- Both operations reserve 21.00 after 80.00 aid against a 100.00 invoice, and
  actually invoke the synthetic reservation insert. Exact 20.00 reservation
  and refusal when existing provider holds consume 80.00 are passing controls.
- This proves the reservation unit, not operation admission, an adapter call,
  a real prompt, a successful charge, a race or a database over-credit commit.
  The batch-65 aid trigger does not cover provider_operation_reservations;
  that absence was read in its Git object, not exercised against PostgreSQL.
- `b65-patrol-final-run.txt`: `    +     "outcome": "reserved",` and
  `    +   "writes": 1,`. Verifier output:
  `B65-C3: 2 expected failing regressions; 2 controls passed`.

## UNCONFIRMED and bounded non-findings

- Gateway preflight (`finance/finance-gateway-invoice.helper.ts:76,127`) still
  derives balance from legacy total/paid rather than shared aid headroom. The
  full canonical initiation path, later reservations, entitlement gates and
  delayed-settlement recovery were read/compared but not reproduced at the
  batch-65 application tree. No additional accepted-charge finding is asserted.
- `financial/financial-payment-invoice-scope.helper.ts:126` calls the updated
  finalizer without the positive-credit option. Source inspection alone is not
  an over-credit finding: the new invoice database trigger independently checks
  shared headroom and can roll back that transaction. No PostgreSQL acceptance,
  rollback/error-mapping or provider-recovery attack was run on this path.
- The generic finance update helper passes a Prisma-shaped data object, but
  `FinanceUpdateInvoiceDto` does not admit amount_paid. A direct untyped helper
  call is not a demonstrated whitelisted HTTP collection bypass; no finding.
- The prior batch-60 candidates, tracker job states and off-branch fixes are not
  retested or closed by this narrowed patrol. Candidate import/deduplication,
  per-finding branch split and activation/live severity remain CTO work.

## Current command receipts

Companions are under `docs/evidence/`; exact commands, cwd, stdout/stderr and exit
codes are retained in each TXT receipt. Jest always uses `--maxWorkers=3`,
clears inherited application environment, and supplies the repository-documented
installed tslib NODE_PATH. Its `--json` result is `b65-patrol-results.json`.

- Final review execution, `b65-patrol-final-run.txt`: expected exit 1,
  `Test Suites: 3 failed, 3 total` and
  `Tests:       6 failed, 6 passed, 12 total`. All failures are security
  assertions, with no skipped tests or runtime/setup failures.
- Final focused lint/typecheck, `b65-patrol-final-checks.txt`: exit 0,
  `B65_ESLINT_PASS: three review specs, zero warnings` and
  `B65_TYPECHECK_PASS: three review specs and imported production paths`.
  This is the narrow test config, not a full production typecheck/build.
- Four adjacent existing suites, `b65-patrol-preservation.txt`: exit 0,
  `Test Suites: 4 passed, 4 total` and `Tests:       50 passed, 50 total`.
  Diagnostic preservation only, not canonical backend proof.
- `node docs/evidence/b65-patrol-verify.mjs`, `b65-patrol-verification.txt`:
  validates exact candidate/test counts and outcomes, no setup failures, current
  source identities against PR #863 and the permitted diff. It verifies an
  EXPECTED RED artifact; its success is not a security-suite PASS.
- Earlier red receipts are retained rather than replaced: `red.txt` and
  `red-final.txt` predate the create-path case and have five failures; the final
  case set has six. `lint-initial.txt` records formatting errors subsequently
  corrected. `checks-complete.txt` records one formatting error introduced while
  adding the create-path test; the final checks include its correction.

No fix, mutation of a production guard, release/convergence claim or live finding
closure is made. The requested regressions intentionally remain red.

---

# Historical batch 58–60 defensive sibling regression review

Scope: `90e4486ce5..744c0648c6`; roadmap item 51 / INV-VERIFY-013. This is a source review and synthetic unit/controller reproduction, not a staging retest, release approval, canonical backend receipt, or claim that the backend is free of other defects. Production code is deliberately left unchanged. The new regressions are deliberately red.

## Outcome and provenance

Six finding groups have reproducing regressions below. B60-R6 duplicates the already tracked SEC-017; B60-R4 is the reissue sibling of the ledger's SEC-022 revoke replay problem. Do not allocate duplicate ledger findings for those existing records. B60-R3 was already noted, without this reproducer, in `backend/src/common/provider-egress-deadline.review.md`.

The first `git status --short` in this session already listed the five `b60-review-*.spec.ts` files for R1–R5 as untracked. They were read, their production call paths were traced, and their results were executed here, not credited from an earlier session. This session added the cross-tenant controls to R1, the independent leaked-count regression to R2, and the R6 controller-registration reproducer. None of the starting untracked work was discarded.

Requirements read: the supplied worker prompt; the entire external `security-adversarial-loop.md` (particularly part 1 steps 5–8); the defense tracker and findings ledger, read-only; root/backend contributor rules; INV-VERIFY-013, INV-TENANCY-035/041, INV-SEC-117/119, INV-CONC-008; feature 78 FR-012/013 and feature 96 FR-009/011 and Data Ownership & Isolation. External tracker/ledger state is contextual, not evidence that any off-branch fix ran here.

## Reproduced open siblings

All test paths below are relative to the repository root. Evidence R is the final unrestricted review-test run described in the command receipts section. Each R quote is a verbatim output line from that command. Authentication and route-role/school publication are synthetic; the target controller/service and the relevant scope/replay/renderer/egress logic are real. No provider, live database, production service, or outside attack tool is invoked.

### B60-R1 — security mutation aliases distinguish an existing sibling-school person from an unknown id

- Shape: one administrative alias resolves a target by tenant and then returns a school-specific 403, while an unknown/other-tenant target returns 404, disclosing existence despite refusing the effect.
- Original fix: `30b3aa4567` added `SameTenantUserGuard` to `PrincipalSessionRevokeController`; `0cdf4686eb` likewise unified support-elevation target refusals.
- Still-open sites: `backend/src/security/security-write.controller.ts:82`, `:99`, `:122`, through `backend/src/security/security-user-tenant.helper.ts:48–56`.
- Test: `backend/src/security/b60-review-session-alias-opacity.spec.ts`.
- Clause: INV-TENANCY-041. This is an opacity defect, NOT proof of a successful cross-school session revocation.
- Evidence R: `    +   "status": 403,` versus `    -   "status": 404,` in each of the three alias failures.
- Controls: foreign-tenant and unknown targets agree for every alias; an in-school login-attempt clear succeeds. The real service rejects sibling targets before its transaction; no claim of cross-school deletion is made.

### B60-R2 — audit-read siblings still scope by tenant without the applicable school

- Shape: the resolve mutation derives an event's school through its subject, but related list/count paths accept no authorizing school scope and return another school's facts in the same tenant.
- Original fix: `0ef5f11a13` scoped audit-event resolution; the batch also fixed school scope in search, batch operations and staff imports.
- Still-open sites: `backend/src/security/security-audit-log-page.helper.ts:18` (read and count); `backend/src/settings/audit-logs-read.helper.ts:32`; `backend/src/settings/settings-ai.service.ts:172–177`. Controllers at `security-events.controller.ts:95` and `settings-admin.controller.ts:54,72` forward tenant only.
- Test: `backend/src/security/b60-review-audit-read-school-scope.spec.ts`.
- Requirements: feature 78 FR-012/013; INV-TENANCY-001/002. INV-TENANCY-035 directly governs the original write, not the sibling read.
- Evidence R: `    +   "event-school-b",` and `    +   "audit-school-b",`. The independent total regression emits `    Expected: 1` / `    Received: 2`.
- The real `AuditDisclosureGuard` remains mounted on the two routes that declare it; it is not replaced with an allow verdict. Its support-disclosure check and receipt do not provide the missing school predicate. `/settings/security-logs` does not declare that guard.
- Controls: a tenant-wide administrator reads both own-tenant schools; the foreign tenant and settings client-telemetry row stay excluded; existing disclosure receipts are asserted.

### B60-R3 — MTN/Airtel tenant gateway status queries lack the import worker's absolute deadline

- Shape: an inactivity timeout does not bound a buffered response whose host keeps sending bytes before the idle timeout; DNS also precedes the request's idle timer.
- Original fix: `500838a621` added an absolute deadline wrapper to the import worker after its pinned-egress change.
- Still-open sites: `backend/src/finance/payment-provider-query-http.helper.ts:307` and `:336`, importing the idle-only helper at `:3`; the underlying request sets `timeout` at `backend/src/finance/provider-egress.helper.ts:89`.
- Test: `backend/src/finance/b60-review-provider-query-deadline.spec.ts`.
- Requirement: the original deadline fix and the status-query helper's stated hard ceiling at `payment-provider-query-http.helper.ts:34–38`. The existing review explicitly records that no general absolute-egress-deadline invariant was found; do NOT mislabel INV-SEC-081's destination-vetting requirement as a time-bound clause. CTO assignment of the general clause remains open.
- Evidence R, for both providers: `    +   "destroyed": false,` and `    +   "settled": false,` after advancing the fake clock beyond the configured request bound.
- DNS and HTTPS transport are injected, not the guard's verdict. Actual destination vetting, pinned request construction and body buffering execute. A byte each second keeps the synthetic response active; cleanup always ends the response and awaits the promise after the expected assertion failure.
- Controls: finite replies complete through the real guard, no request destruction occurs, and no timer remains.

### B60-R4 — invitation reissue's body-intent replay precedes current authority and scope

- Shape: a durable outcome lookup by tenant plus caller-chosen intent returns or conflicts before the current actor's invitation-school authority is loaded.
- Original reviewed guard: `9f43159ad8` protects shared-interceptor replay identities across principals/schools; invitation revocation has the same known SEC-022 ordering problem. Reissue has a separate body-intent replay path.
- Still-open sites: `backend/src/onboarding/invitation-reissue.service.ts:66–71`, then `:170–176`; matching logic in `invitation-reissue.helper.ts` checks stored actor/request identity, not live school authority.
- Test: `backend/src/onboarding/b60-review-invitation-reissue-replay.spec.ts`.
- Requirements: feature 96 FR-009/011 and invitation scope, plus INV-CONC-008/INV-TENANCY-002.
- Evidence R: `    Received promise resolved instead of rejected`; a changed actor gets `    + [ConflictException: This intent id is already bound to a different request.]` rather than the opaque foreign-school result.
- One test moves the original actor to school B before replaying a school-A outcome; another uses a different stored fact actor to show the intent conflict oracle. No fresh invitation or second e-mail is asserted or claimed.
- Controls: without the stored intent the school-B caller already gets RESOURCE.NOT_FOUND; an unchanged school-A actor recovers its own outcome without a transaction or delivery.

### B60-R5 — signup-resume email leaves the URL raw in its HTML attribute

- Shape: a raw URL string in a template literal can break out of an `href` attribute even though the name is escaped.
- Original fix: `a01ea02711` escaped all invitation email string parameters, including server-built/configured URLs.
- Still-open site: `backend/src/communication/email/system-email/resolvers/signup-resume-link.template.ts:35`.
- Test: `backend/src/communication/email/system-email/resolvers/b60-review-resume-link-escaping.spec.ts`.
- Clause: INV-SEC-117 explicitly applies irrespective of the current string's origin.
- Evidence R: `    Expected substring: not "\"><img src=x"` (the assertion finds that substring in the returned HTML).
- Limitation: this is a confirmed renderer/invariant violation, NOT a demonstrated current caller-to-inbox exploit. The separate URL-builder control proves today's token/email parameters are URL-encoded. The existing name-escaping control passes.

### B60-R6 — dev-only cleanup remains registered in production (existing SEC-017)

- Shape: a dangerous development-only route is always registered and relies on a runtime handler check rather than being absent outside an explicit safe-runtime opt-in.
- Original fix: `31e7bc674e` removed `auth/dev/assign-role` from the controller list outside the admitted development case.
- Still-open sites: `backend/src/admin/admin.module.ts:10–14`; `backend/src/admin/admin.controller.ts:91–105`.
- Test: `backend/src/admin/b60-review-dev-cleanup-registration.spec.ts`.
- Requirement: existing ledger SEC-017 and the registration shape of INV-SEC-102/SEC-006. INV-SEC-102 names the original auth route; the general dangerous-dev-route clause, if needed, belongs to the follow-up fix.
- Evidence R: `    Expected: 404` / `    Received: 403` under the R6 failure heading.
- The test loads the REAL AdminModule controller metadata in an isolated registry under production NODE_ENV, mounts that declared AdminController, and sends a real HTTP DELETE with synthetic authentication. Every persistence method is a double; no purge is performed. The refusal is evidence the handler is mounted, not evidence that the production runtime executes a purge.
- Control: the legitimate admin import-history route still answers 200 and predicates the synthetic tenant. Registration fixes must preserve that route rather than remove the whole admin surface.

## Shape-by-shape sibling sweep

Search commands are the file-tool `search_files` invocations, recorded with exact regex, root, production-hit paths and source lines in `defense-regression-review-b60-20261207-searches.txt` and `-searches-supplement.txt`. Test/spec-helper hits were filtered from those transcripts after search. Search hits are discovery, NOT a proof by themselves: the paths below were read through their checks/callers. “No additional confirmed sibling” is bounded to those reviewed paths, not an all-backend PASS.

| Commit / shape | Search and actual sibling path examined | Disposition |
| --- | --- | --- |
| `31e7bc674e` / backup codes have low entropy, bare fast hashes or replayable use | `backup-and-totp`: `generateBackupCodes`, `verifyBackupCode`, `consumeBackupCode`, `randomBytes(4)`; followed Security2faService through SecurityMfaBackupCodesService and inspected the older backup_codes method | Current 2fa flow delegates to the hardened service; older helper remains U2 below. The unrelated staff-number RNG is not an auth code. No additional reachable bypass confirmed. |
| `31e7bc674e` / identity lookup interprets `%` or `_` as ILIKE wildcards, or arbitrarily picks an ambiguous identity | `exact-identifier`: inspected recovery, passkey lookup, guardian import, import dedup, invitation setup-link, whitelist, privacy-rights subject and report-card recipient uses of `exactInsensitive`; inspected BFF SQL equality path | No additional auth-identifier sibling confirmed. Non-identity exact-name dedup candidates are U4, not silently declared safe. Search/contains predicates are not identity equality. |
| `31e7bc674e` / legacy HS256 admitted by default or in a release runtime | `jwt-verifier`: traced `supabase-token-verification.helper.ts` to `admittedLegacyHs256Secret` and the boot assertion | No additional verifier found by this query; original default-enforce attack spec executed in G. No hosted verifier tested. |
| `31e7bc674e` / enrolled factor ignored for ordinary roles | `assurance-policy`: traced snapshot `loadSessionAssurance` into `decideMfaPolicy`; inspected shared session elevation selection | No additional confirmed sibling in these snapshot/policy paths; original ordinary-teacher attack spec executed in G. |
| `31e7bc674e` / sensitive dev route registered everywhere | `dev-only-registration`: followed AdminModule → AdminController cleanup, not only route names | R6 reproduces the already tracked SEC-017. |
| `85f0fa5987` / last-segment route classification misses nested recovery/setup ceremonies | `budget`: inspected LoginBudgetGuard helper and controller route templates; MFA uses CeremonyBudgetStore independently | No further budget bypass confirmed by this review; recovery/setup guard regression executed in G. Existing SEC-008 fixed-window debt is not reclassified as fixed. |
| `85f0fa5987`, `df09abb527` / spelling variants get different budget keys | `budget`: inspected passkey, auth-ceremony normalizer, common abuse budget and system-email/signup/onboarding mailbox builders | Shared NFKC builder used in reviewed budget paths; application-intake's inline NFKC is the same folding shape, not an additional proven bypass. Original normalization specs executed in G. |
| `31e7bc674e` / TOTP guessing has no identity-wide reservation before verification | `backup-and-totp`: followed 2fa verification to shared backup-code verification and read CeremonyBudgetStore reservations | No extra reachable legacy verifier confirmed; old isolated backup helper is U2. Original SEC-018 spec executed in G. |
| `31e7bc674e` / HR import target and reference reads are tenant-only | `school-import-worker`: read staff read/write helpers and role-school logic; examined neighbouring user role-grant/replacement paths and bulk-import job access | No additional confirmed HR sibling in examined paths. Bulk import checks scope before replay and on owned job reads/errors/cancel. Original cross-school HR attacks executed in G. |
| `31e7bc674e` / search index allows another school's hits | Read search controller/service/helper and index bootstrap, including returned-hit filtering; queried neighbouring audit reads | R2 shows the same tenant-only disclosure class in neighbouring audit lists; no second search-specific path confirmed. Original populated-index attack spec executed in G. |
| `31e7bc674e` / batch listing/cancellation ignores school | `school-import-worker`: followed MiscBatchOperationsService and BulkImportJobService get/errors/cancel; inspected enrollment-history authorized transaction wrapper | No additional confirmed batch/job sibling in examined paths. No claim that every queued job type was exhaustively verified. |
| `31e7bc674e` / checked URL and actual network connection diverge, or redirects reach an unvetted destination | `egress`: traced import → absolute wrapper → pinned GET, provider status GETs, MoMo POST and shared webhook primitives | No new destination-vetting bypass reproduced. R3 is time bounding, not SSRF success; SMTP fallback is U3. Original egress refusal and import attacks executed in G. |
| `31e7bc674e` / tenant SMTP configuration chooses arbitrary ports or unvetted addresses | `egress`: read allowed submission ports and resolver, inspected messaging test call site; compared configured SMTP sink usages | No additional port bypass reproduced; DNS fallback concern remains U3. |
| `31e7bc674e` / unencoded tenant identifier changes provider request path | `egress`: examined WhatsApp phoneNumberId interpolation and settings claim uses | Patched test call encodes the path segment; no additional confirmed sibling in reviewed sites. |
| `500838a621` / idle timeout mistaken for absolute DNS/body deadline | `egress`: enumerated both raw provider GET consumers and MoMo POST, read the common absolute wrapper and query callers | R3 confirms both GET siblings; MoMo DNS/POST variant remains U1. |
| `0ef5f11a13` / target row has no school column and authoritative relation is not scoped | `session-opacity` plus audit reads: inspected resolution helper, list/count helper, SettingsAdminController and actual AuditDisclosureGuard | R2 confirms the read/count siblings. The resolution write's existing attack test executed in G. |
| `9d4a16992a` / file attachment accepts an unresolved target id/type | `file-target`: read FileScanAttachService, legacy lifecycle route closure and FilesAttachService's record-authority transaction | No additional enabled target-resolution exploit confirmed. Original spec is CONTAINMENT evidence (empty shipped file.attach grants), not proof target validation was implemented. Replay variant remains U5. |
| `85d0f537b9` / generic payment PATCH accepts immutable amount/tenant/target fields | `payments-list-patch`: read FinancePaymentsExtraController → LegacyPaymentEditDisposition path and compared financial alias predicates | No new arbitrary-field sibling proven. The existing financial invoice `amount_paid` problem is already SEC-023; it is not fixed by the finance payment DTO and this review does not claim otherwise. Original payment attack spec executed in G. |
| `85d0f537b9` / unbounded caller id list fans out a read | `payments-list-patch`: traced uuidListArg's consumer; inspected canonical CSV validation and the status/method list parsers used by export/query paths | No second unbounded UUID-query-list path confirmed among examined finance callers. Enum CSV has a vocabulary-size/duplicate bound; do not conflate it with arbitrary ids. |
| `a01ea02711` / raw system-email strings become markup or attributes | `email-raw-url`, broader `href=|escapeHtml` search: read resume-link builder, EmailTemplatesService and report-card email rendering; examined code templates separately | R5 confirms the resume href sibling; current name/template/report-card escaping is not taken as proof that every mail path was exhaustively covered. |
| `4f77146924` / source scanner misses composite/module authenticating guards | Read compiled-route census and its real module-walk helper; it neutralizes ConfigModule.forRoot before reflection | Original compiled-guard census executed in G; no new unguarded-route claim. No env file is needed by that census. |
| `37aafd8df1` / role assignment or replacement exceeds the actor's school-specific delegation ceiling | Read assignRoleInActorScope and replaceUserRoleSet, including target profile and per-role add/remove checks, not just controller decorators | No additional confirmed role-ceiling sibling in those paths; original mixed-role and all controller variants executed in G. |
| `50f09602e3` / profile PATCH mass-assigns authority fields | Read UsersProfileService's explicit data projection; compare directory/account replacement and DTO attack suite | No additional confirmed profile-write sibling in examined paths; existing mass-assignment attacks executed in G. |
| `50f09602e3` / directory returns sibling-school profiles or role rows | Read directory-page helper and compared profile/role read predicates | No new user-directory sibling confirmed; R2 finds the same disclosure shape in the neighbouring audit console. Original directory attacks executed in G. |
| `50f09602e3` / own-record `:id` route trusts a foreign id | Read existing own-role/locale cases and compared security aliases/self-scoped 2fa | R1 is an administrative-target opacity sibling, not a self-record write bypass. Original own-record cases executed in G. |
| `0cdf4686eb` / support elevation differs for unavailable versus sibling-school targets | Read resolveImpersonationAuthority and the compiled controller/service attack tests, then compared security alias error paths | R1 confirms a sibling opacity hole. Original impersonation attack spec executed in G. |
| `e5ef40f608` / teacher grade writes are not bound to live class+subject authority | Read common grade tenant/ownership entry, imported-row upsert dispatch and report controller authorization | No additional confirmed grade-write sibling; imports call guarded CRUD. Original mixed-bulk/expired-assignment cases executed in G. |
| `e5ef40f608` / detailed grade read exposes a learner to unrelated staff or invalid ids become 500 | Read detailed read attack suite; traced report controller to assertReportCardStudentAccess and its school/teacher relationship checks | No additional confirmed report-read sibling in examined paths; original detailed read spec executed in G. |
| `e5ef40f608`, `bb519bde26` / new writes target a withdrawn learner, while historical finance/grades must remain | Read grade tenant guard's deleted_at filter, import dispatch and payment-history controller's school predicates; compared household link check | No additional confirmed withdrawn-write sibling in examined paths. The historical payment read intentionally retains withdrawn learners; that is not a security fix to remove. Original attacks/retention controls executed in G. |
| `bb519bde26` / tenant-valid learner id is linked to a household without caller-school coverage | Read full membership transaction, including household lock and all existing-member schools; compared medical/conduct learner reads and payment history | No additional confirmed household sibling in examined paths; original link/history attack specs executed in G. |
| `412e3ea3b6` / conduct/medical child operation derives school from a tenant-only learner read | `school-learners`: read shared intake scope helper, medical relation scope and legacy hearing's parent-incident leaf predicate | No additional confirmed learner-intake sibling in examined paths. Original medical, legacy disciplinary and conduct-intake attack specs executed in G. |
| `30b3aa4567`, `3d9742b3ef` / administrative session operations fail scope or leak target existence | `sessions-and-opacity`: read write aliases, shared tenantForTargetUser, SameTenantUserGuard and web-native self/reference contracts | R1 confirms the unchecked aliases; original scoped revoke-all and self/reference specs executed in G. Catalogue refresh changes metadata, not those aliases. |
| `9f43159ad8` / replay identity omits principal/school/effect inputs | `idempotency`: read shared fingerprint/interceptor and invitation revoke/reissue body-intent paths; compared BulkImportJobService's pre-replay scope check | R4 confirms a separate replay authority/opacity path. Passing shared-interceptor isolation does not secure every domain replay store. |
| `3deaf122e8` / contact digest and subject lookup use different canonicalization | `canonical-contact`: read invitation setup lookup/create/digest sites and neighbouring recovery helper | No second digest-versus-create mismatch confirmed in reviewed ceremonies; recovery lookup does not run that same typed-contact digest/create sequence. Original canonical-contact attack spec executed in G. |
| `c73c22f425` / stale BFF handle authenticates or refreshes after rotation | Enumerated read/claim/revoke references and read BffSessionStore's material state/digest checks and the portable SQL attack test | Portable proof B ran here. Stale-handle revocation of only its own session is deliberate, not an authentication bypass. |
| `c73c22f425` / BFF durable attempts and sessions grow without per-user retention/cap | Read the two AUTH-030 measurement cases and session store; do not recast a characterization test as hardening | B measures growth; no new cap or retention fix exists in that commit. An owner retention/cap decision remains open, not a new confirmed attack from this review. |
| `1f25af865f` / security SQL census omission | Read the added allowlist entry and the constant `a.uid`/`a.sid` fragments in the assurance diff | Verification bookkeeping, not an additional runtime hole. No new raw-SQL safety PASS claimed. |
| `634f86f404`, `704646407b`, fixture repairs / tests can pass without proving outcome or depend on wall-clock dates | Read assertion changes and compared explicit expectations/cleanup in the new reproductions | Outcome assertions retained. G includes the two repaired B60 specs. No future-clock independence claim is made for ledger SEC-019. |
| `041c1261cb` / pipefail races with an early-exiting consumer | Read commit message/stat: changes are self-host shell helpers, not backend/src business paths | No backend product fix inferred; this review does not claim it ran the shell regression suite. |

The intervening batch-59 gate selftests, row-proof changes, merge commits and fixture-repair commits are retained in H's exact history. They are not additional backend security production fixes. No claim is made that their entire CI battery was executed here.

## UNCONFIRMED candidates and bounded limits

- U1 — `backend/src/finance/momo-request-to-pay.helper.ts:118–139`: DNS vetting is awaited before axios' 15-second timeout and there is no explicit absolute AbortSignal. What was tried: read the whole POST/exception flow and compared its timeout semantics with the demonstrated GET trickle and the existing deadline review. No axios/DNS wall-clock reproducer was constructed, so no claim that an active POST can trickle forever is made.
- U2 — `backend/src/security/security-mfa.service.ts:159–172`: older backup_codes verification reads unused then updates by id without an unused CAS or attempt reservation. What was tried: traced all `verifyBackupCode` references and searched controller files; the only production wrapper found was SecurityService, while current 2fa uses the hardened backup service. No reachable-route or concurrency exploit reproduced; no additional confirmed finding.
- U3 — `backend/src/integrations/integrations-smtp-port.helper.ts:30–39`: failed/empty DNS falls back to the original hostname rather than a vetted address. What was tried: read resolver and actual nodemailer call configuration and compared pinned egress. No controlled second-resolution transport proof was run; SSRF/rebinding remains unconfirmed, not PASS.
- U4 — `backend/src/financial/fee-structure-dedup.helper.ts:39–40`, finance fee-structure create/update and notification-template exact-name lookups appear in the broad insensitive-equality search. What was tried: contrasted the source predicates with the fixed identity lookups and their literal-wildcard attack suite. These are not account binding; no finance/record-conflation failing test was built. UNCONFIRMED, not a claim the broader LIKE class is eliminated.
- U5 — `backend/src/files/usage/files-attach.service.ts:68–69`: replay returns before the later record-capability authorization. What was tried: read object ownership/school loading, record-authorization transaction and shipped file-attach containment. No enabled-profile authority-loss replay was reproduced; leave UNCONFIRMED rather than claiming containment validates the replay implementation.
- Existing ledger SEC-003/008/009/013/014/020–027 were not closed by this review. In particular, finance versus financial aliases, fixed-window budgets and off-branch fixes must not be silently credited to this checkout. SEC-017 is explicitly reproduced as R6; SEC-022's reissue sibling is R4.

## Command receipts and actual output

All companion filenames in this section start `docs/evidence/defense-regression-review-b60-20261207-`. Each raw receipt includes the exact command and its exit code. Commands with `pnpm exec jest` run from `backend/`; other commands run from the repository root.

- H: `git log --oneline 90e4486ce5..744c0648c6`; `history.txt`. Output includes `500838a621 fix(import): restore absolute download deadline; trickle and cleanup regressions prove bounded egress`. Exit 0. Git also emitted `warning: unable to find all commit-graph files`; this warning is retained, not diagnosed by guesswork.
- G: the explicit `--runTestsByPath` list of the 34 existing attack/census specs, `--maxWorkers=3 --no-cache`, with the documented NODE_PATH resolution for installed tslib; `existing-guards.txt`. Output: `Test Suites: 34 passed, 34 total` and `Tests:       393 passed, 393 total`; exit 0. The same run emitted `A worker process has failed to exit gracefully and has been force exited. This is likely caused by tests leaking due to improper teardown. Try running with --detectOpenHandles to find leaks. Active timers can also cause this, ensure that .unref() was called on them.` This is a diagnostic pass WITH a teardown warning, not an entirely clean runner or canonical verification claim. Import ERROR/WARN lines are retained as output from negative cases.
- R: `NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules pnpm exec jest --maxWorkers=3 --no-cache --verbose --testPathPatterns=b60-review-`; final receipt below is `final-red-rerun.txt` (earlier execution: `final-red.txt`). Expected exit 1. Output: `Test Suites: 6 failed, 6 total` and `Tests:       13 failed, 14 passed, 27 total`. All failures are the named security assertions, not setup/import failures. The six specs intentionally remain failing for the fix lanes.
- C: same six-spec selection with `--testNamePattern=control`; `controls-final.txt`. Output: `Test Suites: 6 passed, 6 total` and `Tests:       13 skipped, 14 passed, 27 total`; exit 0. The skipped count is ONLY this explicit command-line selection of controls; R runs every case and has no skipped cases. No skip/only marker was added to source.
- T: `pnpm exec tsc -p docs/evidence/defense-regression-review-b60-20261207.tsconfig.json`; `final-typecheck.txt`. Output: `REVIEW_TYPECHECK_PASS: six regression specs and their imported production paths`; exit 0. The narrow no-emit config deliberately includes Jest types and the repository's Express augmentation. This is not the full backend production build.
- L: explicit six-file `pnpm exec eslint ... --max-warnings=0`; `lint-resolved.txt`. Output: `REVIEW_ESLINT_PASS: six regression specs, zero warnings`; exit 0.
- B: `node --test --test-concurrency=1 supabase/migrations/tests/bff_session_stale_handle.test.mjs`; `bff-portable.txt`. Output: `ℹ tests 5`, `ℹ pass 5`, `ℹ fail 0`; exit 0. These execute only PGlite's in-process synthetic SQL fixture, not a live/shared Supabase stack. AUTH-030 measures growth and is not a retention fix.

Retained unsuccessful attempts: `red.txt` records the first missing-tslib setup error (`Cannot find module 'tslib' from 'prisma/prisma.service.ts'`) alongside actual renderer/egress failures; `red-resolved.txt` records the subsequent real five-spec reproduction after applying the repository-documented installed-tslib NODE_PATH. `typecheck.txt` records the first narrow-config type-root/Express-augmentation setup errors; the config was corrected, with final T green. `final-lint.txt` records five Prettier errors on the new R6 spec before the formatting-only correction and L. `controls.txt` and `lint.txt` are earlier five-spec receipts, not substituted for the final six-spec results.

No whole-backend suite or canonical runner was run, per the worker's explicit limit. No product fix, migration edit/application to a shared service, deployment, GitHub write, external tracker/ledger mutation, or live-provider request is part of this change. The CTO follow-up is to triage the six reproduced groups, keep duplicates linked to their existing findings, assign the deadline/general-dev-route clauses where necessary, fix under separate authorization, and repeat the exact tests plus the canonical/staging batteries before claiming closure.
