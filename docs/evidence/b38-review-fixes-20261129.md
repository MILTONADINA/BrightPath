# Batch 38 review fixes (replay binding), 2026-11-29

Source: `docs/evidence/review-b38-code-20261129.md` of the review worktree (0 high, 2 medium, 4 low).
Rule all six rest on, `docs/architecture/specs/API_DESIGN_SPEC.md:38`: "`idempotency_key` reserves/deduplicates
one intent and is bound to the catalogue operation, actor/scope, `intent_id` and effect-defining digest".
A reused key with a different effect is the typed 409, never the first answer.

Clause: `INV-CONC-008` (PLATFORM_INVARIANTS_SPEC.md:5927, "A replay identity MUST bind every effect-defining
input"; its "Enforced by" names principal-bound replay identities) fits F1 to F5 and the sweep. F1 also falls
under `INV-TENANCY-029` (a persisted field in Prisma and the ordered migrations; it is not published in
the API, so no DTO/OpenAPI change). F6 fits `INV-CONTRACT-001` only loosely (documented statuses match the
controllers); the general rule is NEW-CLAUSE, text proposed (no clause id added here):
"A list of declared exceptions to a contract check (a route allowed to publish no 2xx) MUST be tested for
tightness: each entry must still be true of the committed contract, so an entry cannot outlive its reason."

Commits, one per row (test and fix together), none pushed:

    56c81adbc8 F1  fix(grades): bind transcript issue replay to the requested field set
    6f872bf103 F2  fix(university): bind invigilator intent replay to actor and body
    629d8f25bc F2  test(university): lifecycle cov fixtures carry actor, reason and version (follow-up)
    c3412bbfcc F3  fix(activities): bind result correction replay to base_version and reason
    eacce6788f F4  fix(assets): bind receipt duplicate-note replay to the recording actor
    7b5d9241d8 F5  test(alumni): complaint replay actor binding fails by name when removed
    13d04e0203 F6  test(openapi): PAUSED_NO_2XX entries must publish no 2xx and name a typed refusal
    d43ab5aa1e     fix(alumni): bind check-in and exit replays (sweep of F5)

## F1 (medium) transcript issue replay ignored requested_fields
- Detect: true on this tree. `transcript-issuance-write.helper.ts` `assertSameIssuance` compared request, issuer
  and `issued_by` only. New specs failed 3/8 before the fix ("expected a refusal").
- The row did NOT already hold the request: it stores the effective document (requested, approved by the issuer
  schema, present in the source), so a wider request that adds a field the issuer schema omits yields the same
  document and cannot be told apart from the first. Comparing document keys alone would miss that case.
  A column was therefore needed: NEW migration
  `supabase/migrations/20261129070000_transcript_issuance_requested_fields_digest.sql` adds nullable
  `requested_fields_digest text` (sha256 of the sorted unique field set; format CHECK; RLS, append-only trigger
  and grants untouched, additive, forward recovery stated). `backend/prisma/schema.prisma` carries it.
- Fix: `requestedFieldsDigest` and `replayedIssuance` in `transcript-issuance-write.helper.ts`; the service
  calls it on the replay path and the lost-race path. Order and duplicates of the field set do not matter.
- Legacy rows (digest null, issued before the migration) fall back to: every field of the stored document must
  have been requested again. This catches a narrower replay; a wider replay of a legacy row that adds only
  fields the schema omitted cannot be detected. Stated limit, not a silent gap.
- Wire: none. Service stays 194 lines.

## F2 (medium) invigilator replacement replay bound neither actor nor body
- Detect: true. 10 of 13 new cases failed before the fix (the three "same body" cases passed).
- Fix: new `university-exam-invigilator-replay.helper.ts` `assertSameInvigilatorIntent` binds invigilator,
  operation, target status, `actor_user_id`, trimmed `reason` and `base_version` (= `expected_version`);
  the replace service also compares the rebuilt replacement's `staff_id` with `replacement_staff_id`.
  Same 409 message as before (`intent_id was already used for another transition`).
- Sweep, same table and same defect: `transition` and `correct` replays in
  `university-exam-invigilator-lifecycle.service.ts` used `sameOrConflict` (assignment, status, operation only,
  no actor). The review said the other routes of the package bind the actor; for these two it was not so.
  Both are now bound, and so is the lost-race winner path (`recordOrReplay`).
  Three existing cov tests (`university-exam-services-a.cov.spec.ts`) had stored rows without the bound
  fields; fixtures gained `actor_user_id`, `reason`, `base_version`; no assertion removed.
- Not covered by a test: the lost-race winner path of `recordOrReplay` uses the same helper but has no
  dedicated binding case.
- Not swept (not touched by batch 38): ~25 other `sameOrConflict` replays in `backend/src/university/`
  (attempts, seats, custody, venue evidence, ...). Many compare only the body, not the actor. Open item for
  the CTO to schedule; see open questions.

## F3 (low) activity correction replay ignored base_version
- Detect: true. 2 of 6 failed before (base_version, reason); value, source_ref and actor were already bound.
- Fix: `ResultReplayBinding.correction {baseVersion, reason}` in `activities-result-replay.helper.ts`
  compared with `corrects_version` and `reason` of the stored version (`reason` added to the select);
  passed from `activities-result-correction.service.ts`. Reason was also unbound, so bound as well.
- Sweep: record replay (`activities-results.service.ts:58,127`) binds actor, value, source_ref, participation;
  recognition replay binds result, audience, publisher. No further gap.

## F4 (low) receipt duplicate-note path not actor-bound
- Detect: true. Decision: the reviewer asked whether it is intended; the task says it is not. 2 of 3 failed.
- Fix: `assertDuplicateNoteActor` in `asj-acquisition.helper.ts`, called before the digest comparison, so a
  different actor gets `ASSET_INTENT_CONFLICT` naming no receipt id and no quantity (the different-quantity
  `ASSET_RECEIPT_CONFLICT` with `firstReceiptId` is now reachable only by the recorder). A second storekeeper
  re-submitting an already recorded delivery note now gets 409 instead of `replayed: true`.
- Two existing specs (`asj-us-58-1.spec.ts`, `asj-proof-rows.spec.ts`) mocked the stored note without
  `recorded_by`; fixtures gained it.
- Sweep: fault replay `asj-maintenance.service.ts:52` binds actor and full-dto digest; receipt intent path
  `asj-acquisition.service.ts:100` binds actor and digest. Work-order replay `asj-maintenance.service.ts:76`
  (`assertIntentReplay`, digest only, no actor) is not touched by batch 38's replay work; left, listed below.

## F5 (low) complaint raised_by mutation survived
- Detect: partly. On this tree the case already existed (`alumni-mentorship-relationship.controller.response-shape.spec.ts`,
  "complain: the same intent from another participant ..."), but it created all reuse promises eagerly. With
  `raised_by` unbound the first expectation threw while the other promises rejected unhandled, so jest killed
  the worker: "Test suite failed to run / Jest worker encountered 4 child process exceptions". A suite
  failure, not a named failing test, which is why a per-test count read 49/49.
- Fix: reuse cases are lazy there; new `alumni-mentorship-complaint-replay-actor.spec.ts` replays the raiser's
  intent as the other participant (same relationship, category, summary): expects `ALUMNI_INTENT_REUSED`, 409,
  no first complaint id in the error.
- Sweep (same service, same shape): check-in and exit replays returned the stored row to any caller in the leaf,
  and exit did so before any authorization. Now bound: `assertSameCheckIn`, `assertSameExit`, `findExitReplay`
  in `alumni-mentorship-relationship.helper.ts`; spec `alumni-mentorship-replay-binding.spec.ts` (10 cases,
  8 failed before). Residual: an out-of-relationship caller who presents an existing exit intent gets 409
  while an unknown intent gets 404 (existence oracle on a random uuid; the lookup precedes authorization
  because an ended relationship no longer authorizes the replay).

## F6 (low) PAUSED_NO_2XX not tightened
- Detect: true; no failing state exists today (all 7 entries are valid), so the test cannot fail first:
  proof is by mutation below.
- Fix: `keeps the paused list tight` in `openapi-success-response.spec.ts`: every entry is in the routes
  that publish no 2xx in the committed `openapi.json`, and has a 4xx/5xx whose description carries a typed
  refusal code (CONTACT_FORM_PAUSED, RELEASE.OPERATION.DISABLED, STORAGE.TRANSFER.LEGACY_UPLOAD_DISABLED,
  CONDUCT.RETENTION.CONCURRENCY_UNAVAILABLE, CAPABILITY_REQUIRED). Generic 401/403/503 boilerplate does not count.

## Sweep list (replay helpers touched by batch 38)
    transcript issue replay       grades/transcript-issuance-write.helper.ts (assertSameIssuance)   now binds field set (F1)
    fault replay                  assets/journeys/asj-maintenance.service.ts:52                     actor + full digest: ok
    receipt intent path           assets/journeys/asj-acquisition.service.ts:100                    actor + digest: ok
    receipt duplicate note        assets/journeys/asj-acquisition.service.ts:110                    fixed (F4)
    activity record replay        activities/activities-results.service.ts:58,127                   actor, value, source_ref, participation: ok
    activity correction replay    activities/activities-result-correction.service.ts:62             fixed (F3)
    activity recognition replay   activities/activities-result-replay.helper.ts replayRecognitionRecord  actor, result, audience: ok
    complaint replay              alumni/alumni-mentorship-relationship.helper.ts assertSameComplaint   ok; now test-proved (F5)
    check-in / exit replay        alumni/alumni-mentorship-relationship.service.ts checkIn, exit        fixed (sweep)
    invigilator replace / transition / correct   university/university-exam-invigilator-*.service.ts   fixed (F2)

## Wire-shape changes
None: no DTO, controller decorator or generated file changed; `backend/openapi.json` and the Dart SDK were not
regenerated. Behaviour change: replays that used to answer 201 with the first body now answer 409 on the routes
above. Documented statuses seen in the committed `openapi.json` that do not list 409: `POST
/mentorship/relationships/{id}/check-ins` (201,401,403,404,503) and `POST /university/exams/invigilators/{id}/corrections`
(201,401,403,503). Both could already return 409 (inactive relationship, stale version), so this is
pre-existing, but the CTO may want it documented at regeneration.

## Open questions
1. About 25 other university `sameOrConflict` replays and the asset work-order replay were not touched by
   batch 38 and were not changed. Sweep them as one batch (cost: one table-driven spec per module), or leave
   until they are next touched?
2. F1 legacy rows: accept the stated limit, or backfill the digest from the audit trail (a data migration;
   the audit row does not hold the requested set, so it is not recoverable)?
