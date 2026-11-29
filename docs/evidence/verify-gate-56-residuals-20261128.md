ACCEPT_WITH_CHANGES

# Independent verification: gate [56] residuals (2026-11-28)

Subject: `7bbef3d42b` (A, five replays), `2b16b22567` (C, transcript issue
answer), `e16fba2708` (B, three refusal-only routes), `0f23fb5450` (D, three
201s), as recorded in `gate-56-residuals-20261128.md`. Clone
`w-verify-gate-56-residuals-1128`. Local diagnostic evidence only: not the
canonical backend runner, not graph admission, not release evidence.

Verdict basis: no assertion and no behaviour was weakened. One test gap was
found on a replay path (a mutation removing the tenant/school predicate from
the fault-replay control read survived the whole `src/assets/journeys`
suite). It is closed by one new test in this commit (the "change" in
ACCEPT_WITH_CHANGES). No product code was changed. The other findings either
existed before these commits or need an owner's decision.

## Runs here

| Command | Result line |
|---|---|
| `npx prisma generate` | `generate exit 0` |
| `npx tsc --noEmit -p tsconfig.build.json` | `tsc exit 0` |
| `npx jest src/activities src/alumni src/common/validation --maxWorkers=3 --silent` | `Tests:       2628 passed, 2628 total` (exit 0) |
| `npx jest src/assets src/university --maxWorkers=3 --silent` | `Tests:       3245 passed, 3245 total` (exit 0) |
| `npx jest src/grades src/export src/lms src/disciplinary/conduct src/staff src/timetable --maxWorkers=3 --silent` | `Tests:       6521 passed, 6521 total` (exit 0) |
| `npx jest src/assets/journeys` (with the new test) | `Tests:       324 passed, 324 total` (exit 0) |
| `npx tsc --noEmit -p tsconfig.json` (specs included) | `0` error lines |

## Mutations (each applied, run, then restored; `git status` afterwards showed only the new spec)

| # | Mutation | Failing case |
|---|---|---|
| 1 | complaint replay returns the raw stored row (`.then((prior) => prior)`) | `complain: the intent replay answers the first write byte for byte and writes nothing` (1 failed) |
| 2 | `readReplacement` drops `tenant_id` | `FR-011: a replayed replace intent returns the recorded transition; reuse elsewhere conflicts` (1 failed) |
| 3 | `receiptView` lines read drops tenant/school | `replays by intent id with the stored receipt view` (1 failed) |
| 4 | correction replay returns the old `replayResultRecord` body | `correct: the intent replay answers the first write byte for byte and appends nothing` (1 failed) |
| 5a | `readFaultReport` opened-control read drops tenant/school | none before this commit (`Tests: 323 passed`); with the new test: `reportFault rebuilds a replay only from out-of-service controls in the caller tenant and school` (1 failed) |
| 5b | `readFaultReport` covering-control read drops tenant/school | same new case fails (1 failed) |

## Claim 1: the five replays answer the first write's body. PROVEN, with findings

(a) The contract. `API_DESIGN_SPEC.md:38-43`: "`idempotency_key` reserves/deduplicates one intent and is bound to the catalogue operation, actor/scope, `intent_id` and effect-defining digest" ... "retry reproduces the same identity/set without extras". `UX_SPEC.md:80`: "duplicate replay returns the original result". Feature 03:276 "server returns the original outcome"; 45:264 "Duplicate request | idempotency hit | original result"; 58:84 "a duplicate delivery note returns the same receipt"; 58:290 "Existing receipt shown"; 87:381 "Duplicate request | Idempotency key | Same result".

What a replay answered before (from the `7bbef3d42b` diff): correction `{ result_id, version, recognition }`; receipt a re-read `{ receipt|null, lines (unordered rows), replayed }` while the first write answered planned `{ kind, ... }` lines; fault the bare row; complaint the whole row including `summary`; replace the bare transition row. Each differed from its first write, which breaks the contract above.

(b) First write vs replay. Each `*.response-shape.spec.ts` case asserts `JSON.stringify(replay) === JSON.stringify(first)`, and mutations 1 and 4 show those cases catch a regression. The receipt is identical apart from `replayed`: the test asserts `JSON.stringify({ ...replay, replayed: false })` equals the first write. That flag is consistent with feature 58:290 ("Existing receipt shown"), and the portal depends on it: `apps/portal/src/pages/asset-journeys/ReceiptDialog.tsx:113` `{result.replayed ? (` ... "This delivery was already recorded". The portal also reads lines as `l.kind ?? l.line_kind` (`ReceiptDialog.tsx:46`), so stored rows (`line_kind`) on the first write break nothing.

(c) No repeated effect. The specs assert one create per table and one audit row: correction `activity_result_versions.create` and `audit_logs.create` 1; receipt `asset_receipts.create` and `asset_receipt_lines.createMany` 1; fault `faults` length 1, `controls` length 2 (seeded plus opened), audit 1; complaint `mentorship_complaints` length 1; replace transitions length 1 and invigilators length 2. Every replay branch returns before any `$transaction`, as the code shows.

(d) Other principal, tenant or school. Every read that rebuilds a body is scoped:
- correction: `activities-result-replay.helper.ts:14-15`, tenant plus organization;
- receipt: `asj-acquisition.service.ts:95-110` and `asj-acquisition-receipt.helper.ts:19` `{ ...where, receipt_id }`;
- fault: `asj-fault-report.helper.ts:33,40` `...where`;
- complaint: `alumni-mentorship-relationship.service.ts:92` `leafWhere(scope)`;
- replace: `university-exam-invigilator-replace.service.ts:44` and helper `:35`, tenant only. Invigilator rows have no school column, and the route asserts tenant-wide scope at `:39`.

The refusal checks are unchanged from before: the correction binds actor, value, source and result; the fault and receipt bind the request digest; replace binds invigilator and operation. The fault and receipt digests do not include the actor (see F-3).

(e) Replay after the record changed. Receipts, receipt lines, faults, complaints and result versions have no update path in `src` (searched for `.update/.updateMany` on those tables: none). Invigilator assignments do change (`university-exam-invigilator-transition.helper.ts:33` `updateMany`), so after a later transition a replace replay answers the current replacement row, not the original (F-4). The fault's covering control is found by an exact `fault_id` match, or else by a timestamp window (F-5). If no control is found the replay is refused with a 404 (covered by a test).

## Claim 2: the transcript issue answer drops `artifact_bytes`, `tenant_id`, `intent_id`, `issued_by`. PROVEN

`transcript-issuance-write.helper.ts` `issuanceView` is applied on the first write, the intent replay and the lost-race replay (`transcript-issuance.service.ts:68`, and in the persist/race branches).

Consumers:
- The portal type `TranscriptIssuance` (`apps/portal/src/lib/api/transcript-issuance.ts:93-108`) declares none of the removed fields, and not `signature` either.
- `IssuanceSourcePreview.tsx:29-47` reads only `transitions, issuance_no, issuer_id, issued_at, source_content_address, artifact_digest, algorithm, key_version, supersedes, retrieval_expires_at`, all still in the view.
- Flutter has no transcript feature (`grep -il transcript apps/flutter/lib` found nothing). Its `artifactBytes` hits are `lms_offline` and `reports`.
- In the backend, `artifact_bytes` outside specs is read only by `transcript-issuance-record.service.ts:53` (server-side digest and signature check) and written in the persist helper.

No consumer breaks. The bytes still download through the FR-019 capability. `transcript-retrieval-fr019.spec.ts` and `us-90-10` compare the downloaded stream with the stored bytes, and they passed in the 6521-test run.

Signature exposure: FR-015 (feature 90:177) "MUST bind issuer, exact bytes, issuance time and the approved ... verification ... mechanism"; FR-018 (:180) "the configured issuer MUST sign the exact bytes". Neither restricts who may see the detached signature. It was already in the issue answer before, the record route does not return it (`transcript-issuance-record.service.ts:87-104`), and O-90-1 (:397) names "detached signature". No change in exposure.

## Claim 3: three routes no longer document a 2xx. PROVEN, with one correction to the record

Code path:
- offline package: the only provider is `{ provide: LMS_OFFLINE_QUIZ_SOURCE, useValue: noOfflineQuizSource }` (`lms-offline-experience.module.ts:61`). `learnerProjection` resolves `null`, so the route answers 404 (no grant), 409 `proofs_missing`, or 409 `package_unavailable` (`lms-offline-quiz.service.ts:66-104`).
- conduct retention: `conduct-retention.controller.ts` `executeRun` throws `CONDUCT_RETENTION_CONCURRENCY_UNAVAILABLE` unconditionally.
- import: the handler is `Promise<never>`, and `ApiImportResults` is used only on this route, so moving the 403 removes it from no other operation.

Guards, roles, throttles and status codes are unchanged: a search of the non-spec diff for `@UseGuards|@Roles|@HttpCode|@Throttle|@SkipRoles|@Post|@Get|@Controller|OperationId|Mutation(` returned only the three added comments.

Correction (F-6): two of the feature specs do sketch a success body:
- 69:156 "bounded projection plus manifest (version, hashes, expiry)";
- 60:227 "per-copy result list" and 60:269 "per-copy result (`COMPLETED`/`EXCEPTED`)".

Removing the 2xx is still right for this build, because no request can receive one. But the evidence file's statement that there are "no fields" understates what those two specs say. Feature 74 defines no import route (table at 74:134-140), and O-74-3 (74:268) says "None in release 1".

## Claim 4: three POSTs document 201. PROVEN

`git grep HttpCode` at `7bbef3d42b~1` and at `HEAD` over the three controllers finds no `@HttpCode` at either point; only the documentation changed. The new shape-spec cases assert no `HTTP_CODE_METADATA` and exactly one documented 2xx, `201`. They passed in the src/staff and src/timetable run (6521 passed).

## Claim 5: assertions. PROVEN, none weakened

`git diff 7bbef3d42b~1..HEAD -- '*.spec.ts' | grep '^-' | grep -c 'expect('` gives `2`, against 58 added. The two removed lines and what replaced them:
- `out.lines.some(l => l.kind === 'REFUSED')` became the same check on `line_kind` (the stored row column);
- `retrieved.equals(Buffer.from(corrected.artifact_bytes))).toBe(false)` became the same check against `storedArtifactBytes(env.issuances, corrected.id)`.

Changed expectations:
- `.resolves.toBe(stored)` on the fault became `.toEqual({ fault: stored, outOfServiceId })`, plus two new `create` not-called checks;
- `.resolves.toBe(recorded)` on replace became `.toEqual({ replaced, replacement })`, a `where` predicate check, and a new 404 case;
- `receipt: { id: 'r1' }` became `{ id: 'r1', request_digest }`;
- the dropped `.mockResolvedValueOnce({ id: 'r1' })` lines were mock setup for a re-read that no longer exists, not assertions.

Every one was replaced by an equal or stronger expectation.

## Findings

HIGH: none.

MEDIUM (existed before these commits; these commits narrowed it, did not cause it):
- F-1. The transcript issue replay is answered before the school-scope check. `transcript-issuance.service.ts:64-68` looks up by `{ tenant_id, intent_id }` and returns. `transcriptRequestSchoolWhere` and `assertRequestStudentInScope` (`:78`, `:86`) run only on a first write. A same-tenant issuer outside the request's school who presents the same `intent_id`, request id and issuer id gets the issuance view. Before `2b16b22567` this also leaked the signed bytes. This conflicts with API_DESIGN_SPEC:38 (key "bound to ... actor/scope").
- F-2. The complaint replay is not bound to its relationship or raiser. `alumni-mentorship-relationship.service.ts:92` finds by `{ tenant, organization, intent_id }` only. A participant of another relationship in the same school who reuses the intent gets that complaint's `{ id, routed_to, state }` instead of a conflict. Before `7bbef3d42b` they got the whole row, including `summary`.

LOW:
- F-3. The receipt and fault replay digests (`intentDigest(dto)`) do not include the actor, so another principal in the same school with the same intent and body gets the first answer. This is unchanged from before.
- F-4. The replace replay reads the replacement row as it is now (`university-exam-invigilator-replace.helper.ts:33-41`). After a later transition of that assignment, the replay is no longer byte-identical to the first write. This was introduced by `7bbef3d42b`: the old replay returned only the immutable transition row. The owner should decide between "original result" and "current state".
- F-5. The fault replay finds a covering control (one that existed before the fault) by time: `created_at <= fault.created_at` and released later or not at all. The single-active-control index (`20261110124424_58_asset_stock_journeys.sql:284`) makes that unique. But a control committed by a transaction that started after the fault's transaction would be missed, and the replay would then answer 404. The fault's audit row stores the exact `out_of_service_id` and would be a deterministic source.
- F-6. Claim 3 record: features 69:156 and 60:269 name partial success fields (see above). The evidence file should not say "no fields".
- F-7. The portal comment `apps/portal/src/lib/api/asset-journeys.ts:46` ("a fresh receipt answers planned lines (`kind`)") is now stale. The code is still correct.
- F-8. A test gap on the fault replay predicates (mutations 5a and 5b). Closed by the new case in `backend/src/assets/journeys/asj-maintenance.cov.spec.ts`.

Note: this working tree held uncommitted changes outside this lane before this job (`backend/openapi.json`, `packages/dart-sdk/**`). They are not this job's and are not in its commit.
