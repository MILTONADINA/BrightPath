# SEC-085 / SEC-086 bounded sibling fixes

Scope: local implementation and diagnostic verification on the assigned branch, not release approval, canonical backend convergence or a live-provider proof. No hosted provider or shared Supabase stack was used. The imported patrol evidence remains historical expected-red evidence, not results credited to this fix run.

## Decisions taken

- Imported e410106b37 with the requested fetch/cherry-pick. Resolved only the report heading conflict by retaining the incoming patrol/history sections and the existing older report. The resulting import is b93cf6ca80.
- Followed the repeated final instruction to make one finished implementation commit on the current branch, in addition to the explicitly requested import commit; did not rewrite either branch or manufacture per-finding branches. Implemented and exercised the money correction before changing the recovery path.
- Reused INV-MONEY-043 and INV-SEC-165 rather than introducing another headroom formula or another security policy. Added enforcement references only to the invariant specification; no formatter was run on that specification.
- Fixed the installment-plan sibling found during the required money sweep: a linked schedule must not promise value already consumed by aid. Kept subtraction of existing active plan reservations after the shared calculation.
- Reproduced and fixed both additional confirmed questions: guard-origin enumeration misses and same-intent credential completion overlap. Preserved typed refusal envelopes and completed-intent replay.
- Retained native durable pending/indeterminate custody rather than inventing a timed takeover of an ambiguous native provider effect. This older schema has no claim-lease column and the shipped native provider is unavailable. The web path retains its existing 30-second lease and expiry recovery. A native live-provider/lease activation design is not established by this patch.
- Lowered only PostgreSQL runner worker concurrency from three to two for the shared-host instruction; no proof floor, threshold, baseline or ratchet was changed.

## Root corrections

SEC-085: backend/src/finance-collection/provider/provider-intent-ledger.helper.ts now calls chargeableBalance, which delegates to computeObligationHeadroom. It subtracts provider-intent holds after the shared aid/allocation/credit/waiver computation, with the existing tenant/school scope and tenant-finance writer transaction retained. No waiver is subtracted twice. Fully aid-covered obligations refuse before reservation/audit writes.

SEC-086: backend/src/auth-ceremonies/auth-ceremony.store.ts serializes issuance and claim by the same server-resolved account-purpose advisory lock. RecoveryCompletionService passes its intent into the transactional attempt+claim. A sibling refusal rolls back the attempt increment; no provider call runs inside the database transaction. Completion retires pending siblings in the session/audit transaction, serialized against issuance. Same-intent pending work conflicts; indeterminate reconciliation uses a CAS to re-enter pending once; completed intents replay without another credential write.

The native path is mounted, not absent: backend/src/app.module.ts imports AuthCeremoniesModule; auth-ceremonies.module.ts:35-40 mounts RecoveryController; recovery.controller.ts:86-111 declares both completion handlers. backend/openapi.json includes /api/v1/auth/recovery/complete and /api/v1/auth/setup/complete as well as the separate web-session variants. CeremonyReleaseGuard and the unavailable identity-provider binding remain unchanged (auth-ceremonies.module.ts:56-59). No enabled native provider or first-release live success is claimed.

## Same-shape money sweep

Searches covered backend/src production TypeScript subtraction expressions, SQL total_amount subtraction, deriveInvoiceBalance and invoiceRemainingBalance definitions/usages; test-only matches were excluded from dispositions. These are source-bound dispositions, not a whole-platform security certification.

| Site | Verdict / authoritative boundary |
| --- | --- |
| finance-collection/provider/provider-intent-ledger.helper.ts:84 | Charge reservation admission: FIXED using the shared helper; original three money regressions are red-before/green-after. |
| finance/payment-plan-invoice-link.helper.ts:87 | Creates a linked installment schedule: FIXED using the shared helper before active-plan reservations. New 21.00-after-80.00-aid regression failed before the correction; exact 20.00 remains accepted. |
| finance/reconciliation-amount.ts:25-29 | Preliminary amount cap, not final admission. reconciliation-apply.helper.ts:184-186 rechecks shared headroom with enforceNoOverCredit in the same transaction. No aid-blind credit can commit through this cap alone. |
| finance/reconciliation-multi-apply.ts:28-37,170 | Candidate/allocation cap; final creditLockedRequired at :182 calls creditLockedInvoice and its shared-headroom post-increment backstop (credit-invoice.ts:77-95,209). Not an independent charge or aid-bypass writer. |
| finance/reconciliation-match-allocation.helper.ts:24; reconciliation-matching.service.ts:115; reconciliation-engine.service.ts:70,128-132 | Matching/split proposal heuristics, followed by the single/multi transactional finalizers above. They do not call a provider to create a new charge. Legacy heuristics can reject a proposed split; no false claim of aid-aware matching quality. |
| finance/finance-reminder-delivery.helper.ts:612-643 | Display/dunning amount and delivery eligibility; it sends a message, not a payment charge. Aid-aware reminder wording/eligibility remains presentation debt, not a reproduced charge-admission bypass. Any payment subsequently requested rederives headroom server-side. |
| finance/finance-student-statement.helper.ts:395-406; finance/finance-payer-read-filter.helper.ts:123-155 | Statement summaries only; these values are not admitted charge amounts. Aid-aware presentation remains distinct from collection admission. |
| finance/finance-invoice-ops.service.ts:138-142; finance/finance-pdf-money.helper.ts:39-65 | CSV/PDF rendering only, not a payment reservation/dispatch. No claim that these legacy balance labels include aid. |
| finance/finance-dashboard.service.ts:141-155; finance/invoices-analytics.service.ts:68-85 | Read-only dashboard/analytics output, not collection admission. Same presentation limitation. |
| financial/invoice-balance.helper.ts:11-39; financial/financial-ledger-read.helper.ts:119,166 | Maintained legacy scalar and read projections. The financial read cannot authorize a provider amount; canonical gateway/pending admission rederives shared headroom. |
| financial/invoice-create.helper.ts:142; finance/invoice-create-serialized.helper.ts:342; finance/credit-invoice.ts:110 | Maintenance of the legacy invoice balance field, not an aid-headroom equation. Positive credits are checked separately at credit-invoice.ts:77-95. |
| finance/mobile-money-settlement.queries.ts:470-472 | Legacy fast-refusal flags only. The already-merged feeCaptureExceedsSharedHeadroom check at :514-524 independently quarantines captures that no longer fit, before application. |
| finance/mobile-money-settlement.queries.ts:560; captured-cash-quarantine.helper.ts:568; stripe-settlement.queries.ts:1659 | Recomputed balance during settlement bookkeeping/reversal, not provider charge admission. The quarantine and Stripe excerpt decrease/reconcile already-recorded cash. |
| finance/finance-organization-scope.helper.ts:856 | Relation-integrity consistency of the legacy stored scalar, not a payable-entitlement calculation. Aid deliberately does not rewrite that scalar (INV-MONEY-043). |
| finance/subscription-billing-summary.helper.ts:69; finance/platform-invoice-totals.helper.ts:43; platform/platform-outstanding-subscriptions.helper.ts:90 | Separate SaaS subscription invoices, not learner fee obligations to which aid_credits attach; also read-only summaries. Not an aid-headroom sibling. |
| finance/finance-gateway-invoice.helper.ts:53; pending-payment-idempotency.helper.ts:165; mobile-money-fee-headroom.helper.ts:27 | Already use chargeableBalance. No duplicate formula introduced. |

## Patrol questions

U1, guard-origin enumeration: CONFIRMED and fixed. The new mixed guard/handler HTTP regression failed with expected event count one versus zero. The global EnumerationSignalFilter now observes guard refusals and delegates to the unchanged canonical HttpExceptionFilter. It shares the interceptor instance; a WeakSet prevents double counting handler errors. The strengthened regression asserts no event at 29 misses and one at 30. Sources: common/security-signals/enumeration-signal.interceptor.ts and its existing spec; AppModule global provider wiring.

U2, same-intent overlap: CONFIRMED and fixed on both paths. Native pending replay previously entered setPassword again; web claim previously admitted its same-intent arm while its lease was live. Native pending now conflicts and indeterminate resume is CAS-protected. Web claims require an unclaimed or expired lease; the existing failClaim path releases a finished failed attempt for retry without resetting the attempt count. The real-engine web regression failed before that change and passes after it; existing revocation/provider-failure recovery cases remain asserted.

U3, aid-aware reminder/reconciliation: NOT another reproduced charge-admission defect. The exact reminder remains aid-blind display/dunning debt (finance-reminder-delivery.helper.ts:612-643); reconciliation's decisive post-increment shared-headroom guard is credit-invoice.ts:77-95 through reconciliation-apply.helper.ts:184 and reconciliation-multi-apply.ts:182. The existing finance suite exercises those finalizers. Do not infer correct aid-aware message wording or matching suggestions from this result.

U4, roster completeness: NOT the parent-audience truncation sibling. TeacherClassesService.getClassRoster/getClassEnrollments have capped display reads (teacher-classes.service.ts:120-138,174-192), but getClassParents/getAllParents/getParentsByIds use the separate complete enrolled-student/guardian join (teacher-parents.service.ts:44-75,124-125,139-164), not those roster methods. No roster count is used as a complete send audience. This does not certify a complete paginated roster UX or close an unmeasured large-class usability question.

## Existing assertions / fixtures

- auth/web-ceremonies/ceremony-link.store.spec.ts: the exact CAS predicate assertion now excludes the insecure same-intent/live-lease arm; the full assertion remains.
- auth-ceremonies/us-05-3-recovery-sequence.spec.ts:89: the simulated lost response now explicitly settles the winner as indeterminate before replay, instead of pretending a still-pending provider call may be entered again. Every original outcome/budget assertion remains.
- auth/public-surface-part4b.G25.spec.ts:454-470: unresolved artifact writes change from three (two verification counters and an attempted no-op artifact UPDATE) to exactly two verification counters; the third assertion is replaced by zero artifact-attempt UPDATEs. The identity-opaque responses and zero non-counter effects are still asserted.
- Existing SQL-CAS fixture spies model the new account lookup/lock without removing their original write assertions. Provider/plan fixtures supply empty ledger and aid delegates required by the shared reader.

## Executed evidence and limits

Initial requested fail-fast money run: three failed, three controls passed, exit 1; separate native run: two failed, three controls passed, exit 1. A same-intent native regression, a real-engine web same-intent regression, guard-origin enumeration and linked-plan headroom each also failed before its production correction. These are expected-red evidence, not PASS claims.

Mutation: disabling only the native sibling predicate in the production store caused the migration-schema case to fail (one failed, thirteen passed, exit 1). The predicate was restored; all fourteen repository-contract cases pass, exit 0. No mutation remains in the source.

Diagnostic suites (all executed with --maxWorkers=2 and explicit file lists):

- finance: 355 suites, 4870 tests passed, exit 0, b68-fixes-finance-final.log. An earlier default-heap run crashed one worker; that file passed alone with an 8192 MB heap and the complete module rerun then passed.
- auth-ceremonies plus link-store/enumeration: 65 suites, 459 tests passed, exit 0, b68-fixes-auth-final.log. The final public-surface fixture correction is checked separately with the web/census run.
- provider: 21 suites, 221 tests passed, exit 0, b68-fixes-provider-final.log. Web/census: 39 suites, 527 tests passed, exit 0, b68-fixes-web-census-final.log. Both logs retain the explicit input lists.
- final imported regression/control files, including the two added sibling cases: two suites, thirteen tests passed, exit 0; machine results in b68-fixes-regressions.json.
- real migration-schema PGlite repository contract: fourteen passed after restoration, exit 0. This engine serializes transactions; it proves SQL/state transitions and provider-boundary overlap, not independent-connection PostgreSQL lock contention.
- node scripts/run-pg-effect-fences.mjs: PG_FENCES_RESULT exit=0 passed=12 failed=0 total=12 skipped=0 todo=0; exact owned container removed. This existing whole-chain money-effect proof is a component preservation check, not direct database coverage of provider_intents or linked plan reservation.
- Build typecheck: NODE_OPTIONS=--max-old-space-size=10240 npx tsc -p tsconfig.build.json --noEmit, exit 0. The strict two-regression tsconfig also passed, exit 0.
- Applicable changed TypeScript files: Prettier followed by ESLint --max-warnings=0, exit 0. Existing CJS/MJS runners also passed node --check; the effect-runner selftest passed.
- Specification traceability, tenancy invariants, behavioural proofs, ratchet maintenance, gate floors, R122 wiring, OpenAPI backward compatibility/freshness/response schemas, unbounded-query scan, backend-only Jest mount and assertion-free ratchet were executed without weakening their baselines.
- Full backend/portal/Flutter suites: NOT RUN (orchestrator). No CI-wide, canonical coverage, production deployment, live credential change or release-readiness claim.

Self-check: reviewed production diff, changed assertion intent, test registration through existing backend/repository-contract discovery, source caps, no newly added casts/suppressions, query bounds and spec-only-added-lines diff. The imported frozen review JSON/verifier contains historical cast spellings; those are evidence strings, not new executable TypeScript casts, and were not silently rewritten. Final command receipts and Git status remain the authority for execution/commit results.
