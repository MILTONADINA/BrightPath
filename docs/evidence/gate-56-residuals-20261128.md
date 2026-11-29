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

| Measure | Before | After |
|---|---|---|
| Gate [56] growth (`^  + ` lines of a fresh export) | 9 | 0 |
| Operations whose OpenAPI entry changed (JSON diff of the two exports) | | 12 (only `responses`) |
| New component schemas | | 11 |
| Changed or removed existing component schemas | | 0 |

The checker still exits 1, only because 152 baseline entries are now closed
and it asks for `--update` (sealing the baseline is not this package's act).

## A. Replays that answered another body (fixed, one DTO each)

The contract: UX_SPEC state table, "Committed/already committed | Requires
authoritative receipt; duplicate replay returns the original result";
bp-trace 09 (BP-IDENTIFIER-CONTRACT-001), "Replay identical intent through a
route alias and observe the same result". Per feature:

| Operation | Sentence asking for it | Was (replay) | Now (first write and replay) |
|---|---|---|---|
| ActivitiesResultsController_correct | feature 03 failure table: "retry with the same `intent_id` and `Idempotency-Key`; server returns the original outcome (INV-CONC-006)" | `{ result_id, version, recognition }` | `resultCorrectionView` → `ActivityResultCorrectionViewDto` `{ result_id, version, corrects_version }` from the stored version row; a version that corrects nothing is an intent conflict |
| AssetJourneyAcquisitionController_receive | feature 58 FR-002: "a duplicate delivery note returns the same receipt" | planned lines `{ kind, quantity, reason }` vs stored rows, nullable receipt | `receiptView` (`asj-acquisition-receipt.helper.ts`) → `AssetJourneyReceiptResultDto`: stored receipt row, stored line rows (ordered), `replayed` |
| AssetJourneyMaintenanceController_reportFault | feature 58 API table: "`/maintenance/faults` \| fault report with triage \| idempotent" | bare maintenance_faults row | `faultReportBody` / `readFaultReport` (`asj-fault-report.helper.ts`) → `AssetJourneyFaultReportDto` `{ fault, outOfServiceId }`: the control the fault opened, else the asset's control active when it was recorded |
| AlumniMentorshipRelationshipController_complain | feature 45: "Duplicate request \| idempotency hit \| original result" | whole mentorship_complaints row, summary included | `complaintView` → `AlumniMentorshipComplaintResponseDto` `{ id, routed_to, state }` |
| UniversityExamInvigilatorLifecycleController_replace | feature 87: "Duplicate request \| Idempotency key \| Same result" | bare transition row | `replacementView` / `readReplacement` (`university-exam-invigilator-replace.helper.ts`) → `UniversityExamInvigilatorReplacementView` `{ replaced, replacement }` |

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

| Operation | Feature spec | Why no DTO | What is documented now |
|---|---|---|---|
| LmsOfflineContentController_offlinePackage | feature 69: "Offline package: bounded projection plus manifest (version, hashes, expiry)"; API row: "Returns 409 `OFFLINE_QUIZ_UNAVAILABLE` ... unless all proofs are recorded" | no field list; the port types it `Record<string, unknown>`; the only bound source is `noOfflineQuizSource` | 409 (as `ApiResponse`), 404 |
| ConductRetentionController_executeRun | feature 60 API row: "`/conduct/retention-plans/:id/executions` \| execute reviewed plan \| per-copy result list" | no fields; the handler refuses (503) before any read | 503 |
| ProviderDataExchangeImportController_importResults | feature 74: no import route in the API table; O-74-3 "None in release 1" | no success body anywhere; empty `exchange.import.create` grant | 403 (moved from the swagger helper onto the route), 409, 422 |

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

1. Receipt replay flag: should an intent replay of `POST /assets/receipts`
   answer `replayed: true` (today, and what the portal reads) or be
   byte-identical with `replayed: false`? Candidates: keep the flag
   (current), or drop it and let the portal tell "already recorded" another
   way.
2. Transcript issue answer: is the projection above the intended "issuance
   with key/version", or should it be the minimal `{ id, issued_at, ... }`
   (which would need the portal preview to read the record route)? Should
   `signature` be served by the record route instead?
3. Fault replay when the covering control was deleted: today 404
   `RESOURCE_NOT_FOUND`; controls are never deleted by the application.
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
