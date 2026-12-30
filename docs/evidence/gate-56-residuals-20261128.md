# Gate [56] residuals: the last nine operations (2026-11-28)

Gate [56] / INV-CONTRACT-023 (`scripts/check-openapi-response-schemas.mjs`).
Clone `w-gate-56-residuals-1128`, branch
`feature/batch36-settings-offline-preflight-gate56-20261128`, base HEAD
`974f4377c6` (batch 36: both parts of the last package, see
`gate-56-last-a-20261128.md` and `gate-56-last-b-20261128.md`).

Scope: local package completion only, not graph admission or release
evidence. `backend/openapi.json` and the baseline were not edited: the
measurement export was written outside the repository and checked there.

## Result

| Measure                                                               | Before | After                 |
| --------------------------------------------------------------------- | ------ | --------------------- |
| Gate [56] growth (`^  + ` lines of a fresh export)                    | 9      | 0                     |
| Operations whose OpenAPI entry changed (JSON diff of the two exports) |        | 12 (only `responses`) |
| New component schemas                                                 |        | 11                    |
| Changed or removed existing component schemas                         |        | 0                     |

The checker still exits 1, only because 152 baseline entries are now closed
and it asks for `--update` (sealing the baseline is not this package's act).

## A. Replays that answered another body (fixed, one DTO each)

The contract: UX_SPEC state table, "Committed/already committed | Requires
authoritative receipt; duplicate replay returns the original result";
bp-trace 09 (BP-IDENTIFIER-CONTRACT-001), "Replay identical intent through a
route alias and observe the same result". Per feature:

| Operation                                            | Sentence asking for it                                                                                                                | Was (replay)                                                                | Now (first write and replay)                                                                                                                                                                                        |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ActivitiesResultsController_correct                  | feature 03 failure table: "retry with the same `intent_id` and `Idempotency-Key`; server returns the original outcome (INV-CONC-006)" | `{ result_id, version, recognition }`                                       | `resultCorrectionView` → `ActivityResultCorrectionViewDto` `{ result_id, version, corrects_version }` from the stored version row; a version that corrects nothing is an intent conflict                            |
| AssetJourneyAcquisitionController_receive            | feature 58 FR-002: "a duplicate delivery note returns the same receipt"                                                               | planned lines `{ kind, quantity, reason }` vs stored rows, nullable receipt | `receiptView` (`asj-acquisition-receipt.helper.ts`) → `AssetJourneyReceiptResultDto`: stored receipt row, stored line rows (ordered), `replayed`                                                                    |
| AssetJourneyMaintenanceController_reportFault        | feature 58 API table: "`/maintenance/faults` \| fault report with triage \| idempotent"                                               | bare maintenance_faults row                                                 | `faultReportBody` / `readFaultReport` (`asj-fault-report.helper.ts`) → `AssetJourneyFaultReportDto` `{ fault, outOfServiceId }`: the control the fault opened, else the asset's control active when it was recorded |
| AlumniMentorshipRelationshipController_complain      | feature 45: "Duplicate request \| idempotency hit \| original result"                                                                 | whole mentorship_complaints row, summary included                           | `complaintView` → `AlumniMentorshipComplaintResponseDto` `{ id, routed_to, state }`                                                                                                                                 |
| UniversityExamInvigilatorLifecycleController_replace | feature 87: "Duplicate request \| Idempotency key \| Same result"                                                                     | bare transition row                                                         | `replacementView` / `readReplacement` (`university-exam-invigilator-replace.helper.ts`) → `UniversityExamInvigilatorReplacementView` `{ replaced, replacement }`                                                    |

No replay writes anything. One deliberate difference remains: the receipt
answer keeps `replayed` (false on the first write, true on a replay); the
portal shows "already recorded" from it (`ReceiptDialog.tsx`). Every other
byte of the replay is the first answer, and the test asserts exactly that.

Tests changed to the new truthful bodies (no assertion removed): the
receipt intent-replay case of the asset service spec now expects the stored
row it is given (no re-read), the refusal-line check reads `line_kind`, the
fault and replacement replay unit cases expect the rebuilt body; two mock
re-reads that no longer happen were dropped. New coverage cases: a replay
whose out-of-service control is gone (404), `resultCorrectionView` on a
recording version (intent conflict).

## B. Successes this build cannot reach (2xx removed, refusals kept)

| Operation                                          | Feature spec                                                                                                                                                                    | Why no DTO                                                                                                                                                                     | What is documented now                                                                                                |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| LmsOfflineContentController_offlinePackage         | feature 69: "Offline package: bounded projection plus manifest (version, hashes, expiry)"; API row: "Returns 409 `OFFLINE_QUIZ_UNAVAILABLE` ... unless all proofs are recorded" | Correction in continuation: the feature does name partial manifest fields; the port types it `Record<string, unknown>` and the only bound source remains `noOfflineQuizSource` | 200 partial `LmsOfflineQuizPackageDto` contract restored; 409 (as `ApiResponse`), 404 retained; runtime still refuses |
| ConductRetentionController_executeRun              | feature 60 API row: "`/conduct/retention-plans/:id/executions` \| execute reviewed plan \| per-copy result list"                                                                | Partial fields are defined: per-copy result (`COMPLETED`/`EXCEPTED`, feature 60:269); the handler still refuses (503) before any read                                          | 503                                                                                                                   |
| ProviderDataExchangeImportController_importResults | feature 74: no import route in the API table; O-74-3 "None in release 1"                                                                                                        | no success body anywhere; empty `exchange.import.create` grant                                                                                                                 | 403 (moved from the swagger helper onto the route), 409, 422                                                          |

Both checks accept a refusal-only operation: the checker counts only 2xx
responses, and `controller-response-schema-invariant.spec.ts` counts any
`ApiResponse` on the route. `ApiConflictResponse` is not in its list, so the
offline 409 is written as `ApiResponse({ status: 409 })` (same OpenAPI).
Note: `ConductRetentionRunService` (FR-014) exists in the module with a
per-copy result shape but is not wired to this route; publishing its shape
waits for the route to answer it.

## C. Transcript issuance: no bytes in JSON

Feature 90 API table: "`/transcripts/requests/:id/issue` ... returns
issuance with key/version". That names the answer as the issuance, not its
fields; FR-015 and FR-018 name what an issuance binds (issuer, exact-bytes
digest, issuance time, verification mechanism, supersession, state trail,
retrieval expiry). `issuanceView` (`transcript-issuance-write.helper.ts`) →
`TranscriptIssuanceResponseDto` projects exactly those plus the id the
download takes and the detached `signature` (the verify route takes it; no
other route returns it). Withheld: `artifact_bytes`, `tenant_id`,
`intent_id`, `issued_by`. This is wider than the minimal reading (id,
status, issued-at): the portal's `IssuanceSourcePreview` shows issuance
number, issuer, frozen source, digest, algorithm and key version, and the
row has no status column. The bytes still download by capability (tested).

## D. Documented status

`PayrollCorrectionController_approveCorrection`,
`TimetableVersionExceptionController_record` and
`TimetableVersionWithdrawController_withdraw` now document 201, which Nest
sends for a POST without `@HttpCode`; no status code changed. Each shape
spec asserts no `@HttpCode` metadata and a single documented 2xx, `201`.

## Open questions

1. Resolved by the follow-up instruction: keep `replayed: true` for receipt
   replays, as feature 58:290 ("Existing receipt shown") and ReceiptDialog
   require. Its published Boolean property now has an explicit description
   and a metadata assertion; runtime first-write/replay assertions remain.
2. Transcript issue answer: is the projection above the intended "issuance
   with key/version", or should it be the minimal `{ id, issued_at, ... }`
   (which would need the portal preview to read the record route)? Should
   `signature` be served by the record route instead?
3. Fault replay with missing/malformed audit evidence or a deleted recorded
   control fails closed with 404 `RESOURCE_NOT_FOUND`; it never substitutes
   another control by timestamp.
4. The 152 closed baseline entries need the owner's `--update` seal.

## Proof run here

Commands and result lines are in the job's final report: `tsc --noEmit -p
tsconfig.build.json` (exit 0); the touched shape specs plus
`src/common/validation` and `fr-005-endpoint-conformance.spec.ts` (28
suites, 409 tests passed); jest of `src/activities`, `src/assets`,
`src/alumni`, `src/university`, `src/lms`, `src/disciplinary`,
`src/export`, `src/grades`, `src/staff`, `src/timetable` (all exit 0); a
mutation run turning each of the five replays back into its old body (7
cases fail, one or two per operation), restored byte-for-byte; prettier and
eslint on the changed files; `check-spec-traceability.mjs` PASS; the fresh
export count (0); gitleaks.

## Continuation

Local diagnostic completion only: not a canonical backend receipt, graph
admission, release readiness or production evidence. The continuation prompt
requires one final commit on the current branch; the three inherited numbered
fix commits are retained, not rewritten or recommitted.

### State found and disposition of every numbered item

`git log --oneline -20`, `git status --short`, and `git diff --stat` were run
before edits. HEAD was `a3714ba5ab`. The initial in-lane uncommitted diff was
reviewed in full: 60 lines in the maintenance response-shape spec, adding the
fault-audit fixture and the F-5 neighbouring-control regression. It was kept
and completed. Pre-existing changes to `backend/openapi.json` and
`packages/dart-sdk/**` were left untouched and are excluded from this commit.

| Task item              | State found                                           | Continuation action                                                                                                                                                                             |
| ---------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 / F-1                | Committed in `2631dbca7c`                             | Rechecked replay school/actor refusals; found and fixed a remaining existence distinction when FR-026 is blocked: authorize an unknown intent's request before the activation gate too          |
| 2 / F-2, F-3           | Committed in `63e9b28d1b`                             | Reran complaint, receipt and fault actor-conflict cases and removal mutations                                                                                                                   |
| 3 / F-4                | Committed in `a3714ba5ab`                             | Reran replace, later confirm, replay-equals-original in both nullability modes; mutation to current assignment fails both                                                                       |
| 4 / F-5                | Regression test uncommitted; implementation absent    | Initial regression failed (expected control `...001b`, received neighbour `...0019`); implemented exact audit-bound control lookup and fail-closed malformed/missing audit cases                |
| 5 / offline correction | Not started                                           | Test first: metadata expected 200 but received no success status; restored partial DTO without changing the refusal-only runtime                                                                |
| 6 / remaining LOW      | Not recorded                                          | Corrected F-6 evidence here; F-7 deferred because its portal comment is outside the permitted lane; F-8 predicate assertions adapted and strengthened for the deterministic audit/control reads |
| 7 / receipt flag       | Boolean already published, runtime assertions present | Retained true on replay, added property description and direct route-bound metadata test                                                                                                        |

The first focused continuation run returned `Tests:       1 failed, 28 passed,
29 total`: only the unfinished F-5 case failed. After completing the work, all
touched module directories and common validation passed in this session (see
commands below). No previous worker test claims were accepted without rerunning.

### Contract and implementation decisions

API_DESIGN_SPEC.md:38-40, whole sentence:

> `idempotency_key` reserves/deduplicates one intent and is bound to the
> catalogue operation, actor/scope, `intent_id` and effect-defining digest; it
> is not release authority even if a particular contract uses the same bytes;

Features 45:181, 58:210 and 90:295 each say:

> Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5;
> the existing `IdempotencyInterceptor` also accepts the legacy
> `X-Idempotency-Key`) plus a body `intent_id`, both bound to
> `catalogue_operation_id`, actor/scope and semantic digest.

Feature 45:171 specifies the complaint route as "Raise a complaint" with
"`intent_id`; routes to safeguarding" for a "participant"; :210 names
"relationship id, actor, minimum evidence, state" for complaints. Thus the
existing `assertSameComplaint` binds relationship, raiser, category and summary.
Its registered refusal is 409 `ALUMNI.INTENT.REUSED`; receipt/fault use the
registered 409 `ASSET.INTENT.CONFLICT`. The transcript actor refusal remains
the existing reused-intent ConflictException. School outsiders receive the
ordinary request 404, for both known and unknown intents, even when FR-026
blocks issuance. FR-026 still refuses authorized new issuance before GPA reads,
signing or writes; the old request-not-read assertion now asserts the explicit
authorized request predicate, not a weaker gate or a removed assertion.

F-4 uses the module's immutable transition rows, not a mutable current answer:
the replacement's earliest transition records its creation-state
`from_status`/`base_version`. The module has no stored replace response/audit
snapshot; only these two lifecycle columns are updated by the transition helper.
Feature 87:381: "Duplicate request | Idempotency key | Same result".

F-5 uses the `maintenance.fault.recorded` audit written in the same transaction
as the fault, whose `changes.out_of_service_id` names the control opened or
kept. Its lookup binds tenant, fault id, resource type, action, success and the
school recorded in `changes.organization_id`. The control read binds that exact
id, asset, tenant and school. Missing audit data or control yields the existing
404; no timestamp fallback remains. The old two-control predicate test now
checks the audit predicate and exact control predicate instead, retaining its
result, count, scope and identity assertions.

Feature 69:156, verbatim:

> - **Offline package**: bounded projection plus manifest (version, hashes, expiry); never contains protected partitions.

Feature 69:176, verbatim:

> | `GET` | `/lms/quizzes/:id/offline-package` | Offline quiz package | Returns 409 `OFFLINE_QUIZ_UNAVAILABLE` with a connected recovery hint unless all proofs are recorded in the profile. |

The published partial `LmsOfflineQuizPackageDto` therefore names `manifest`
with `version`, `hashes`, `expiry` exactly. These three fields' wire types,
hash algorithm/layout, expiry format, version format and the bounded
projection's exact field names/types are not defined in that text. They remain
open, rather than inventing scalar types or a projection body. Manifest child
schemas deliberately leave `type` unspecified; a metadata test asserts this.
No quiz source, profile, capability, enabled journey or runtime success changed.
Both no-proof and all-proof/no-source cases still assert typed 409
`LMS_OFFLINE.QUIZ.UNAVAILABLE`.

Remaining LOW findings (F-3 through F-8): F-3 actor bindings reverified; F-4
original-state reconstruction reverified; F-5 fixed here; F-6 corrected above
for both feature 69 and conduct retention (the latter's per-copy statuses do
not mean its refusal-only handler implements a success); F-7's stale
`apps/portal/src/lib/api/asset-journeys.ts:46` comment is deferred solely because
`apps/**` is outside this worker's lane; F-8 now protects both audit and control
scope predicates, with the earlier time-window read removed altogether.

### Checks rerun in this session

Commands below run from `backend` unless noted. Jest summaries were not piped;
exit codes were captured and printed by the command wrapper. No whole backend
suite or canonical runner was invoked.

| Command                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Actual result line                                                                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `npx prisma generate >/dev/null 2>&1`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `prisma generate exit 0`                                                                                                                      |
| `export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Set once for subsequent terminal checks                                                                                                       |
| `npx tsc --noEmit -p tsconfig.build.json`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `tsc build exit 0`                                                                                                                            |
| `npx jest src/grades src/export src/assets src/alumni src/university src/lms src/common/validation --maxWorkers=3 --silent`                                                                                                                                                                                                                                                                                                                                                                                                                                            | `Test Suites: 1009 passed, 1009 total`; `Tests:       8696 passed, 8696 total`; `all touched modules and common validation exit 0`            |
| Same full-module run, teardown observation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `A worker process has failed to exit gracefully and has been force exited.` (runner still returned exit 0; not a claim of leak-free teardown) |
| `npx jest src/grades/transcript-issuance-replay-scope.spec.ts src/grades/fr-026-activation-gate.spec.ts src/assets/journeys/asj-acquisition.controller.response-shape.spec.ts src/assets/journeys/asj-maintenance.controller.response-shape.spec.ts src/assets/journeys/asj-maintenance.cov.spec.ts src/alumni/alumni-mentorship-relationship.controller.response-shape.spec.ts src/university/university-exam-invigilator-lifecycle.controller.response-shape.spec.ts src/lms/lms-offline-content.controller.response-shape.spec.ts --maxWorkers=3` after restoration | `Tests:       58 passed, 58 total`; `restored mutation and activation proof tests exit 0`                                                     |
| `npx prettier --check` on all 22 follow-up TypeScript files selected by `git diff --name-only 427f1a60cb -- backend/src`                                                                                                                                                                                                                                                                                                                                                                                                                                               | `All matched files use Prettier code style!`                                                                                                  |
| `npx eslint --max-warnings=0` on those same files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `follow-up eslint exit 0`                                                                                                                     |
| Root: `python3 scripts/code-quality-subgates.py god-files`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `PASS: 8118 source files scanned with four per-tree floors`                                                                                   |
| Root: `node scripts/check-spec-traceability.mjs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `spec traceability: 389 clauses, 100 gates, 374 mechanical, 15 PROCESS, 0 UNENFORCED, 389 falsifiable / 0 not, 389 justified`; `PASS`         |
| Root: `gitleaks git --redact --log-opts 'origin/dev..HEAD'`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `11:39PM INF no leaks found` (rerun after final commit separately)                                                                            |

### Mutations rerun, then restored

One combined guard-removal run used the six response/replay specs (grades,
receipt, fault, complaint, replacement, offline content), `--maxWorkers=3
--verbose`. It returned `Test Suites: 6 failed, 6 total`, `Tests:       12 failed,
22 passed, 34 total`, `expected guard-removal mutation battery exit 1`.
These are EXPECTED failures, not passing test claims:

| Numbered fix | Mutation                                                                          | Named failing case                                                                                                          |
| ------------ | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| 1            | Remove replay request authorization and issued-by binding                         | outsider known/unknown refusal and other in-scope actor cases                                                               |
| 2            | Disable actor guard for receipts/faults; disable complaint identity/payload guard | one same-intent/other-actor case per route                                                                                  |
| 3            | Return current replacement instead of restoring first-transition state            | `replace: a replay after the replacement assignment moved on still answers the first write (F-4)` (both nullability modes)  |
| 4            | Restore old opened-control/time-window lookup                                     | `reportFault: a replay names the control the fault kept from its own audit row, never a neighbouring control by time (F-5)` |
| 5            | Remove offline-package 200 decorator                                              | `offlinePackage publishes exactly the feature 69 partial manifest and keeps its 409 and 404`                                |
| 6            | Documentation correction/deferred out-of-lane comment                             | Not executable; no guard to remove; F-8 predicates covered by the maintenance spec                                          |
| 7            | Publish receipt `replayed` as String instead of Boolean                           | `receive publishes the replayed boolean the receipt dialog uses` and the runtime shape test                                 |

An additional isolated mutation put the activation gate before the unknown
intent's school authorization. `npx jest
src/grades/transcript-issuance-replay-scope.spec.ts --maxWorkers=3` returned
`Tests:       1 failed, 3 passed, 4 total` and `expected activation-order mutation
exit 1`: the blocked-activation outsider case received ConflictException rather
than NotFoundException. Restoring authorization ordering passed in the separate
58-test restored run above. All mutation edits were restored before lint and
finalization; no baseline, generated contract or SDK was regenerated.

F-8 received two additional mutation checks using `npx jest
src/assets/journeys/asj-maintenance.cov.spec.ts --maxWorkers=3`: removing both
control and audit scope predicates returned `expected F-8 scope-predicate
mutation exit 1`; restoring the control predicates but leaving the audit
unscoped returned `expected audit-only scope-predicate mutation exit 1`.
Each run had `Tests:       1 failed, 15 passed, 16 total` and failed the
tenant/school predicate test. After restoring both predicates, that same command
returned `Tests:       16 passed, 16 total` and `restored F-8 audit and control
scope tests exit 0`. A subsequent check of all follow-up TypeScript files
returned `final follow-up prettier and eslint exit 0`.

The evidence Markdown's first formatting check could not load the root's
`prettier-plugin-tailwindcss`; using the existing backend `.prettierrc`
explicitly succeeded: `npx prettier --config .prettierrc --check
../docs/evidence/gate-56-residuals-20261128.md` returned `All matched files use
Prettier code style!`. No dependency or formatter configuration was changed.
