# FIRST_SCHOOL_PORTAL_V1 acceptance corrections (proposed for owner review), 2026-11-08

Status: proposed. Not approved. Digests and BLUEPRINT_RECONCILIATION.json are not rebound here; the CTO does that.

Scope: the `flagged_v1` candidates from the five fix-worker reports (bpfix1, bpfix2, bpfix3, bpfix4, bpfix6). Each requirement id appears in `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md`, except where noted.

Counts: 28 flagged entries in total (bpfix1 1, bpfix2 7, bpfix3 2, bpfix4 13, bpfix6 5). BP-CAND-0010 is flagged twice (bpfix1 and bpfix4), so there are 27 unique candidates. The 28 count is correct as an entry count, not as a candidate count.

Not in this set: BP-CAND-0017 and BP-CAND-0024 (bpfix1 applied) and the group 3 corrections (bpfix3 applied) were already committed earlier (c911a9dbc, 5a502d9fa) and are in HEAD.

Method: each proposed clause was checked against the cited BLUEPRINT.md byte span, read through docs/architecture/BLUEPRINT_RECONCILIATION.json (span start/end, sha256 verified). A clause is applied only if it is in the cited span. Where a worker's proposal was a partial phrase ("add:", "append:"), the full replacement text is written here.

Mirror rule: each applied change is made to the AC line and to the "Acceptance:" line of the same "Scenario BP-CAND-xxxx" block. Where the same body text is shared by other owner AC lines inside that candidate's scenario, those lines are changed too, so the mirror stays faithful. Those extra lines are marked "shared".

## A. Applied (PRODUCT_SPEC.md)

Columns: candidate | requirement | AC lines changed | before (changed clause) | after (changed clause) | cited span and quoted words | stricter for V1?

1. BP-CAND-0010 | BP-FILE-TRANSFER-001 | BP-BLUEPRINT-0010-R01-AC-001; R02-AC-001 (shared); Scenario BP-CAND-0010 | body starts "Change object/purpose/scope" | prefix "No client calls Supabase PostgREST, business RPCs, Edge Functions, Realtime, table/list Storage APIs or Prisma;" | BP-SPAN-0603: "No client calls Supabase PostgREST, business RPCs, Edge Functions, Realtime, table/list Storage APIs or Prisma." | Yes. Uses the bpfix4 text (verbatim span). The bpfix1 text (from BP-SPAN-0123) is not used: its added words "tables, RPC or Storage listing" are not in that span.

2. BP-CAND-0111 | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0111-R01-AC-001; R02-AC-001 (shared); Scenario BP-CAND-0111 | "before grades, finance, messages, documents, events and offline replay" | "before list/detail, grades, attendance, finance, messages, notifications, documents, exports, downloads, events and offline replay" | BP-SPAN-0176: "list/detail, grades, attendance, finance, messaging, notifications, documents, exports, downloads and offline replay" | Yes. "events" is kept; the worker's text dropped it, and the span does not say to drop it.

3. BP-CAND-0120 | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0120-R01-AC-001; Scenario BP-CAND-0120 | (none; appended) | appended: "; a failed provider refresh or persistence step must not create two live sessions or destroy the last known recoverable session." | BP-SPAN-0196: "a failed provider refresh or persistence step must not create two live sessions or destroy the last known recoverable session" | Yes. The worker's "must not destroy" wording was not verbatim, so the span sentence is used. The table row BP-SESSION-REFRESH-AC-001 is not edited (not a flagged id).

4. BP-CAND-0145 | BP-IDENTITY-PASSWORD-001 | BP-BLUEPRINT-0145-R01-AC-001; Scenario BP-CAND-0145 | (none; appended) | appended: "; reject known-compromised values where supported." | BP-SPAN-0236: "reject known-compromised values where supported" | Yes. The password-history / breach-service clause is not added here; see section B (BP-CAND-0148).

5. BP-CAND-0154 | BP-SESSION-LIST-001 (AC owned by BP-SESSION-REVOKE-001, which is in V1; BP-SESSION-LIST-001 itself is not in V1) | BP-BLUEPRINT-0154-R01-AC-001; Scenario BP-CAND-0154 | (none; appended) | appended: "; a separately authorized security actor may revoke the necessary scope with reason and audit, but cannot inspect raw credentials." | BP-SPAN-0248: "A separately authorized security actor may revoke the necessary scope with reason and audit, but cannot inspect raw credentials." | Yes. Applied because the AC line is owned by a V1 row.

6. BP-CAND-0082 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0082-R01-AC-001; R02-AC-001 (shared); Scenario BP-CAND-0082 | "omit unauthorized totals" | "omit unauthorized counts, totals, aggregates, existence and sort keys" | BP-SPAN-0227: "cannot reveal unauthorized counts, existence, sort keys or aggregates"; BP-SPAN-0127: "do not reveal unauthorized existence or totals" | Yes.

7. BP-CAND-0189 | BP-OPS-SIGNAL-001 | BP-BLUEPRINT-0189-R01-AC-001; Scenario BP-CAND-0189 | (none; appended) | appended: "; independent tests also cover invalid/overlapping configuration, zero/invalid maxima, missing/absent/exempt states, duplicate and concurrent submission, draft disclosure, offline restart/conflict, publication/correction/withdrawal, report snapshot integrity, relationship revocation and document reissue." | BP-SPAN-0310: "Independent tests cover invalid/overlapping configuration, ... zero/invalid maxima, missing/absent/exempt states, duplicate and concurrent submission, draft disclosure, offline restart/conflict, publication/correction/withdrawal, report snapshot integrity, partial rendering, relationship revocation and document reissue." | Yes. "partial rendering" is already in the AC.

8. BP-CAND-0212 | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0212-R01-AC-001; Scenario BP-CAND-0212 | "separate eligible-adult opt-in" | "separate eligible-adult, default-private, purpose-specific opt-in" | BP-SPAN-0344: "separate eligible-adult, default-private, purpose-specific opt-in" | Yes.

9. BP-CAND-0213 | BP-PROGRESSION-WITHDRAW-001 | BP-BLUEPRINT-0213-R01-AC-001; Scenario BP-CAND-0213 | "accepts minimal optional reason and preserves" | "accepts minimal optional reason and cannot coerce health, family or financial disclosure, and preserves" | BP-SPAN-0345: "cannot coerce health, family or financial disclosure" | Yes.

10. BP-CAND-0308 | BP-OFFLINE-PRELOAD-001 | BP-BLUEPRINT-0308-R01-AC-001; R02-AC-001 (shared); Scenario BP-CAND-0308 | (none; inserted) | inserted: "each journey declares actors, data fields, conflicts, unsupported actions and compaction, and missing or incompatible metadata fails closed;" | BP-SPAN-0478: "must declare its actors, ... data fields, ... compaction, ... conflicts, unsupported actions ... Missing or incompatible metadata fails closed." | Yes.

11. BP-CAND-0333 | BP-COUNTRY-PROFILE-EVIDENCE-001 | BP-COUNTRY-PROFILE-EVIDENCE-AC-001; Scenario BP-CAND-0333 | (none; appended) | appended: "; a capability is supported only for the exact approved country/institution/release profile that has product, legal, provider, security, accessibility, operational and real-environment evidence." | BP-SPAN-0518: "A capability is supported only for the exact approved country/institution/release profile that has product, legal, provider, security, accessibility, operational and real-environment evidence." | Yes.

12. BP-CAND-0351 | BP-ACADEMIC-LEVEL-001 (AC lines owned by ACADEMIC-LEVEL, ACADEMIC-SUBJECT, ACADEMIC-CALENDAR) | BP-BLUEPRINT-0351-R01/R02/R03-AC-001 (shared); Scenario BP-CAND-0351 | "CBC, KCSE, WAEC and term examples do not configure" | prefix "Core-school academic configuration is not a universal African curriculum;" and "examples such as CBC, KCSE, WAEC or one term calendar are fixtures only and do not configure" | BP-SPAN-0550: "Core-school academic configuration is not a universal African curriculum." and "Examples such as CBC, KCSE, WAEC or one term calendar are fixtures only." | Yes.

13. BP-CAND-0352 | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0352-R01/R02/R03-AC-001 (shared); Scenario BP-CAND-0352 | "A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate;" | "A changed grade threshold, rank, attendance percentage, payment status or provider result cannot automatically admit, promote, repeat, graduate or exclude a learner;" | BP-SPAN-0551: "No threshold, rank, attendance, payment or provider result automatically admits, promotes, repeats, graduates or excludes a learner." | Yes.

14. BP-CAND-0364 | BP-ERROR-CONTRACT-001 | BP-BLUEPRINT-0364-R01-AC-001; Scenario BP-CAND-0364 | (none; appended) | appended: "; empty is not error." | BP-SPAN-0574: "Empty is not error" | Yes. The worker's "queued is not saved" sub-claim is not applied (worker judged it covered by BP-UX-STATE-MODEL-AC-001). BP-UX-STATE-MODEL-AC-002 (same body text) is not edited: it is a different requirement.

15. BP-CAND-0390 | BP-ERROR-CONTRACT-001 | BP-BLUEPRINT-0390-AC-001; Scenario BP-CAND-0390 | (none; appended) | appended: "; an idempotent replay returns the one existing intent/effect result, not a duplicate-conflict error." | BP-SPAN-0615: "An idempotent replay returns the one existing intent/effect result/status; it is not a duplicate-conflict error." | Yes.

16. BP-CAND-0400 | BP-FILE-CONFIRM-001 | BP-BLUEPRINT-0400-AC-001; Scenario BP-CAND-0400 | (none; appended) | appended: "; confirmation verifies the received byte count, detected type/signature and digest and moves only to QUARANTINED." | BP-SPAN-0628: "verifies the reservation, exact provider object/version, received byte count, detected type/signature and digest ... moves only to `QUARANTINED`" | PARTIAL. The worker asked for negative tests (mismatch at confirmation). The span says only that confirmation verifies these fields; it does not say a mismatch must fail, so the negative-test requirement is not added. Owner decision needed if the negative test is wanted.

17. BP-CAND-0407 | BP-OFFLINE-INTENT-001 (AC lines owned by OFFLINE-INTENT and OFFLINE-SEND) | BP-BLUEPRINT-0407-R01-AC-001; R02-AC-001 (shared); Scenario BP-CAND-0407 | (none; inserted) | inserted: "sync accepts only generated, allowlisted catalogue_operation_id types and rejects any other item with its own typed result;" | BP-SPAN-0636: "accepts only generated, allowlisted `catalogue_operation_id` types"; "return committed, conflict, rejected, ... state" per item | Yes. "rejects ... with its own typed result" is derived from the per-item result list in the span.

18. BP-CAND-0410 | BP-EVENT-FEED-READ-001 | BP-BLUEPRINT-0410-AC-001; Scenario BP-CAND-0410 | (none; appended) | appended: "; multi-instance publication, duplicate/out-of-order delivery, retention gap, slow consumer and reconnect are acceptance cases." | BP-SPAN-0640: "Multi-instance publication, duplicate/out-of-order delivery, retention gap, slow consumer and reconnect are acceptance cases." | Yes.

19. BP-CAND-0396 | BP-EXPORT-GENERATE-001 | BP-BLUEPRINT-0396-R01-AC-001; R02-AC-001 (shared); Scenario BP-CAND-0396 | (none; appended) | appended: "; a client-side export of currently loaded rows is not a complete report." | BP-SPAN-0623: "A client-side export of currently loaded rows is not a complete report." | Yes.

20. BP-CAND-0394 | BP-PAGE-COMPLETENESS-001 | BP-BLUEPRINT-0394-AC-001; Scenario BP-CAND-0394 | (none; appended) | appended: "; every list enforces a maximum page size and binds tenant/resource scope." | BP-SPAN-0621: "Every list enforces a maximum page size and binds tenant/resource scope" | Yes.

21. BP-CAND-0148 | BP-IDENTITY-MFA-001 | none (see B) | none | none | none | Folded into item 4 by the worker's own note, but the clause is not applied: see B.

Total applied: 20 candidates changed (items 1-20). Item 21 is refuted.

## B. Not applied

Candidate | requirement | status | reason and span text

BP-CAND-0148 | BP-IDENTITY-MFA-001 | REFUTED (as an edit to the MFA AC) | The proposed text (password history/hash, breach-service rule) is not MFA text. It is in BP-SPAN-0253, which is cited by this candidate but not by BP-CAND-0145, which is the password AC. Applying it to the password AC would need the 0145 candidate's span list corrected in the ledger first. Owner / CTO to re-cite. Span text: "BrightPath stores no password history/hash and never sends a credential to a third-party breach service."

BP-CAND-0402 | BP-FILE-CAPABILITY-CUSTODY-001 (AC BP-BLUEPRINT-0402-IMMUTABLE-AC-001 under CONTROL_PREREQUISITE BP-BLUEPRINT-0402-IMMUTABLE-001) | OWNER | BP-SPAN-0630 says the file/release decision is still pending among three options (promotion, provider immutability, or expiry plus re-verification). The approved requirement at PRODUCT_SPEC.md:2523 already selects immutable promotion, so the proposed "keep the pending owner choice" text would change an approved requirement. This is an owner decision.

BP-CAND-0513 | BP-TIMETABLE-DRAFT-001 | REFUTED | Proposed text ("teacher/class/subject/room/resource/timezone collisions and stale bases remain visible ...") is not in BP-SPAN-0838, which only maps the names to criteria ids. Shared withdrawal text in DRAFT R01/R02/R03 is a real defect class; the criterion text has to come from a reviewed source, not this span.

BP-CAND-0518 | BP-ATTENDANCE-POLICY-001 (and six sibling owners) | REFUTED | Proposed per-owner criteria (for example "duplicate/reserved configured_session_id") are not in BP-SPAN-0848, which names the criteria ids only.

BP-CAND-0524 | BP-ATTENDANCE-CAPTURE-001 | REFUTED | "every learner initializes UNMARKED" is not in BP-SPAN-0860 (the span says "Marks present/absent/late"). The offline-commit scenario split is also not in that span.

BP-CAND-0545 | BP-APPLICATION-SUBMIT-001 (and three siblings) | REFUTED | Proposed per-owner criteria are not in BP-SPAN-0901, which names the criteria ids only.

BP-CAND-0548 | BP-PROGRESSION-PROMOTE-001 (and four siblings) | REFUTED | Proposed "lifecycle mapping" criteria are not in BP-SPAN-0910, which names the criteria ids only.

Alternative proposal for BP-CAND-0010 (bpfix1, BP-SPAN-0123 paraphrase) | REFUTED in favour of the bpfix4 text (item 1). Its added words "tables, RPC or Storage listing" are not in BP-SPAN-0123.

## C. Counts

- Flagged entries: 28. Unique candidates: 27.
- Applied to PRODUCT_SPEC.md: 20 candidates (items 1-20), covering 50 changed lines in PRODUCT_SPEC.md (git diff: 50 insertions, 50 deletions), including shared-text lines and Scenario mirrors.
- Partial: 1 (BP-CAND-0400, negative-test clause not added).
- Refuted: 6 (BP-CAND-0148 as an AC edit, 0513, 0518, 0524, 0545, 0548). Plus the bpfix1 alternative for 0010.
- Owner: 1 (BP-CAND-0402).
- Files changed: docs/product/PRODUCT_SPEC.md and this file only.
- No ids changed. No JSON, bp-trace, CSV or digest changed.

## D. Stricter for V1?

Every applied change adds a condition or a named case (stricter). None removes a condition. The one exception is the wording change in item 12 ("CBC, KCSE, WAEC and term examples do not configure" -> "examples such as CBC, KCSE, WAEC or one term calendar are fixtures only and do not configure"), which keeps the meaning and adds "fixtures only" from the span.
