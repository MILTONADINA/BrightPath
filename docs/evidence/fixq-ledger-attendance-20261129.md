# Ledger findings, attendance module: five decided items (2026-11-29)

Branch `feature/batch38-gates-20261129`. One commit per row, plus fix-ups and this record.
Rows: attendance-7, attendance-5, attendance-12, attendance-9, attendance-8 (all five now CLOSED
in `scripts/masterpiece/state.json`; `ledger_integrity.py` PASS; pins in
`docs/evidence/gate66/proofs-fixq-attendance-20261129.json`).

Decisions are the CTO's (2026-11-29 02:55 CST; attendance-7 replaced at 05:16 CST) and were not re-opened.
Readings taken under standing clarification (e), one line each, are marked READING.

Wire changes (all additive unless stated; `backend/openapi.json` and the SDKs are NOT regenerated):
- GET /attendance/markable-classes: new optional query `cursor` (uuid); new response field `meta.nextCursor` (string|null). `page`, `limit`, `data`, `meta.page/limit/hasMore` unchanged. A caller with no capture grant now gets 403 'The capability for this operation is not granted.' (was: 200 with an empty page).
- POST /attendance/entries and /attendance/entries/bulk: new optional body field `correction_reason` (string, max 500).
- Documented statuses added (no behaviour change): PATCH records/:id 400, 409; DELETE records/:id 409; POST records 400; POST entries 409; POST entries/bulk 409; POST records/bulk 400, 404, 409; POST sessions 400. The three routes whose 201 was implicit declare it again (empty description, as before).
- Behaviour (status codes already documented elsewhere): DELETE records/:id now answers the existing 409 for a submitted or completed register (before: deleted). POST entries / entries/bulk answer 409 for a changed mark on a committed register without `correction_reason`. Offline `attendance_records.upsert` on a committed register that would change an existing mark answers the existing sync conflict.

---------------------------------------------------------------------------------------------------

## attendance-7 (BINDING -> CLOSED), markable-classes scan, commit ee4c4c98c1

1. Still true on this tree: yes (`attendance-markable-classes.service.ts` queried `{ tenant_id }` only, offset-paged to the end of the tenant).
2. Clause: INV-TRUTH-006 (a completeness fix must not be an unbounded materialisation); INV-TENANCY-013 for the school predicate.
3. Test first: `backend/src/attendance/attendance-7.markable-classes-scope.INV-TRUTH-006.spec.ts`. Pre-fix it failed 3 of 3 (no grant refusal; no school/year predicate; no cursor).
4. Fix (decision of 05:16 CST): `requireAttendanceCaptureGrants` first (one refusal before any class read, same for no classes or many), then `classes where { tenant_id, organization_id in <granted schools>, academic_years: { tenant_id, is_current: true }, id > cursor }`, keyset batches of 100, look-ahead row for a truthful `hasMore`, `meta.nextCursor`. The per-class predicate is still the canonical write guard, now also given the capture grants (`resolveAttendanceClassOrganizationFromSnapshot` gained an optional 7th argument), so the list equals what a write accepts. No tenant-wide scan, so no separate ceiling.
   READING: "current academic period" = the tenant's `academic_years.is_current` year (no term table is joined; a class of a non-current year is not markable). `page` still works without a cursor (offset over authorized rows); with a cursor `page` is ignored.
   Sweep: no other unbounded `while`/offset scan in `backend/src/attendance` (`grep "while ("` finds only this one).
5. Mutation (service restored to HEAD): `Tests:       3 failed, 3 total`; restored: `Tests:       3 passed, 3 total` x3.
Readers of the feed:
- Portal: `apps/portal/src/lib/api/attendance-configured.ts:261` `listMarkableCohortIds` (adapted here: follows `meta.nextCursor`, bound 50 pages, throws instead of truncating; used by `apps/portal/src/pages/attendance/ConfiguredSessionMark.tsx:37`; test `apps/portal/src/tests/pages/attendance/attendance-7.markable-cursor.test.ts`, 2 passed). File is 293 lines (cap 300).
- Flutter (for the Flutter batch, not touched): `apps/flutter/lib/core/offline/attendance_class_scope.dart:53` `markableAttendanceClassIds` (page loop on `page`/`hasMore`, still correct against the new feed; it should follow `meta.nextCursor` and treat 403 as "no authority"; tests `apps/flutter/test/features/attendance/attendance_markable_classes_test.dart`, `offline_class_feed_test.dart`, `apps/flutter/test/core/offline/class_cache_pagination_test.dart`). Generated: `packages/dart-sdk/lib/src/api/attendance_api.dart:1179`, `packages/shared/src/api/generated/operations.ts:2473` (regenerate at batch time).

## attendance-5 (HYPOTHESIS owner -> CLOSED), register delete, commit 186c7ea12e (+ 3dbf70ec43 spec adaptation)

1. Still true: yes (`removeRecord` deleted any status except approved, no audit row; the offline delete the same).
2. Clause: NEW-CLAUSE. General text: "A record the platform treats as committed (its status says it was submitted, completed or approved) MUST NOT be hard-deleted; it is corrected. An uncommitted draft MAY be discarded, and the discard MUST write an audit fact, attributed to the actor, in the same transaction as the delete; a failed audit insert MUST fail the discard (INV-SEC-010)." (INV-AUTHZ-038 covers approval only.)
3. Test first: `backend/src/attendance/attendance-5.register-discard.audit.spec.ts` (stateful fake with rollback) and `backend/src/sync/attendance-5.sync-register-discard.spec.ts`. Pre-fix: `Tests:       4 failed, 2 passed, 6 total` for the first.
4. Fix: `attendance-register-discard.helper.ts`: Serializable transaction, `deleteMany where { id, tenant_id, organization_id, status: 'draft' }`, audit_logs `DELETE`/`AttendanceRecord` with prior status, class and day, `school_id`, `user_id`. Anything not draft answers the existing 409. Sibling fixed: the offline delete `sync-attendance-record-delete.helper.ts` (raw `status = 'draft'` predicate, audit on the replay's client). Not changed: `admin.controller.ts` test-data purge (env-gated dev/test purge, not a register delete route).
   READING: "committed" = every status other than `draft` (submitted, completed, approved), fail closed.
5. Mutation (service + sync helper restored): `Tests:       7 failed, 3 passed, 10 total` (both specs); restored: `Tests:       10 passed, 10 total` x3.

## attendance-12 (HYPOTHESIS spec -> CLOSED), documented refusals, commit 6c86426727

1. Still true: yes (PATCH/DELETE records/:id documented 404 only).
2. Clause: INV-CONTRACT-001 (the OpenAPI document must match the controllers) is the nearest; it does not say refusal statuses. NEW-CLAUSE text: "Every typed refusal status a handler's own path can send MUST be declared on its operation in OpenAPI."
3. Test first: `backend/src/attendance/attendance-12.documented-refusals.INV-CONTRACT-001.spec.ts` reads the swagger metadata of the seven routes; pre-fix `Tests:       7 failed, 7 total`. The statuses are the ones existing specs assert (409: attendance-register-integrity, attendance-mark-atomicity; 400 ATTENDANCE.DATE.INVALID: attendance-record-update-day, attendance-sessions.service; 404: mark service).
4. Fix: `attendance-refusals-api.decorator.ts` (`ApiAttendanceRefusals(...)`), applied to the routes in the wire list above; `attendance.controller.ts` is now 145 lines (cap 150). Declaring any `@ApiResponse` drops Swagger's implicit success, so the three routes with an implicit 201 declare `ApiCreatedResponse({ description: '' })` to keep the document byte-compatible.
   Sweep: remaining attendance controllers already declare the 404/409 their specs assert (stats, sessions GET, configured session/commit/correction/policy, commit-read). The tertiary controllers were not swept (no spec in this job asserts their statuses).
5. Mutation (three controllers restored): `Tests:       10 failed, 10 total`; restored: `Tests:       10 passed, 10 total` x3. (The 201 tests also fail pre-fix because the metadata held no 201; they guard the regression the decorator could introduce.)
   openapi.json NOT regenerated.

## attendance-9 (HYPOTHESIS owner -> CLOSED), correction after commit, commit e00968493d

1. Still true: yes (`status` overwritten in place on any non-approved register).
2. Clause: NEW-CLAUSE. General text: "A change to an existing mark of a committed record MUST be a correction that carries a reason and keeps the prior value, written in the same transaction as the change; before commit the mark MAY be overwritten in place."
3. Test first: `backend/src/attendance/attendance-9.entry-correction.spec.ts` (single entry and batch writers) and `backend/src/sync/attendance-9.sync-entry-correction.spec.ts`. Pre-fix: `Tests:       6 failed, 6 passed, 12 total` for the first.
4. Fix: `attendance-entry-correction.helper.ts`. On a register whose status is not draft, a write that alters an existing mark (status, notes or arrival time) needs `correction_reason` (409 otherwise, nothing written) and writes an `audit_logs` `UPDATE`/`AttendanceEntry` fact holding prior, next, reason, actor, school, in the same transaction. A resend of identical values needs nothing. `correction_reason` is stripped before the Prisma write. Paths: POST entries, POST entries/bulk; sibling: the offline replay (`rewritesCommittedMark`, a replay carries no reason, so it is a sync conflict). The bulk-mark path (`records/bulk`, disabled for every school) never overwrites (it refuses prior marks) so it needs no reason.
   READING: the "correction with a reason that keeps the prior value" is stored as a durable audit fact, not a new table (no migration); a first-class `attendance_entry_corrections` table with RLS would cost a migration, a Prisma model and a read API: say if you want it. New marks on a committed register are not corrections (no prior value).
5. Mutation (helpers + sync runner restored): `Tests:       7 failed, 8 passed, 15 total`; restored: `Tests:       15 passed, 15 total` x3.

## attendance-8 (HYPOTHESIS owner -> CLOSED), durable absence alert, commit 695ce65a71

1. Still true: yes (`void this.notifyGuardiansOfAbsence(` after the mark committed).
2. Clause: NEW-CLAUSE. General text: "A notification that is a consequence of a recorded fact MUST be written to the durable outbox in the transaction of that fact (at-least-once, idempotent on the fact's identity) and MUST NOT be sent from a floating promise."
3. Test first: `backend/src/attendance/attendance-8.absence-alert-outbox.spec.ts` (real outbox acceptance on the in-memory outbox double) and the attendance-8 block of `attendance-mark.service.spec.ts`. Pre-fix: `Cannot find module './attendance-absence-alert.helper'`; wiring `Tests:       2 failed, 17 skipped, 1 passed, 20 total`.
4. Fix: `enqueueOutboxIn(tx, ...)` split out of `enqueueOutboxTx` (same behaviour, 92 outbox tests pass); `attendance-absence-alert.helper.ts` writes one batch per newly absent learner on the mark's transaction, intent id derived from register + learner (a replay adds nothing); the outbox's relationship (`comm_recipient_relationships`, purpose guardian_messaging) and budget gates apply at acceptance and preference, quiet hours, budget, relationship again at dispatch; a refusal by those gates (422/403) leaves the mark, any other error rolls the mark back. Recipient selection (guardian account, identity.relationships FR-012/FR-017) is unchanged (`reachableLearners`). The in-flight method and `void` are removed.
   READING: FR-002/LB-08 still deny the alert (`isAttendanceGuardianAbsenceNoticeApproved()` is false) because no spec names a notice source; I did not add a switch. So nothing is sent in production until that owner approval exists; the path is durable when it does. One SMS per absent learner (the outbox body is per batch), so a guardian of two absent children gets two. `NotificationService` stays injected in `AttendanceMarkService` but is unused (removing it changes six spec constructors; follow-up).
   Specs migrated: the eight legacy fan-out tests of `attendance-mark.service.spec.ts` (notifyAbsence call shapes) were replaced by three transaction tests plus helper tests; `attendance-absence-fanout.FR-012.spec.ts` and `identity-FR-012-FR-017-FR-022-disclosure-paths.spec.ts` keep every scenario and now probe `reachableLearners` instead of the removed method.
5. Mutation (mark service + transaction helper restored): `Tests:       2 failed, 17 skipped, 1 passed, 20 total`; restored: `Tests:       25 passed, 25 total` x3 (mark.service + attendance-8 specs).

---------------------------------------------------------------------------------------------------

Fix-ups: 3dbf70ec43 (sync-helper spec still mocked the old delete), 966fdf358c (loop-only expect counted by the vacuous ratchet: 28 -> 27 = baseline), and the final commit (single-entry prior read via `findMany take 1` so the pinned `attendance-direct-entry-race.spec.ts` stays byte-identical; ledger CLOSE; this record).

Existing specs adapted (fixtures/assertions moved to the new rule, none lowered): attendance-register-integrity (C5 delete tests), FR-016.legacy-attendance-leaf (draft-only DELETE predicate), attendance-register-target-no-oracle.F-5 (audit delegate, date), attendance.service.spec, sync-helper.service.spec, sync-attendance-kill-matrix.spec (the "accepted once" edit now runs on a draft register), sync-upsert.service.spec, attendance-markable-classes.{service,service.cov,controller}.spec.

Open questions for the CTO: (1) attendance-9 audit-fact vs a dedicated corrections table; (2) attendance-8 stays dark until a guardian-notice source is approved; (3) "current academic period" = `is_current` year (no term predicate); (4) tertiary attendance controllers not swept for attendance-12.
