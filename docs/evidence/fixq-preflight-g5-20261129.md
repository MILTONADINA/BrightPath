# V1 preflight group G5 fix pass (2026-11-29)

Base `eedea50da1`. Source: `preflight-v1-rows-20261129.json` (rows G5.1, G5.2, G5.4, G5.5, G5.8, all not MET).
Checklist: `docs/architecture/PREFLIGHT_CHECKLIST.md` Gate 5. Inventory: `docs/release/V1_PREFLIGHT_EVIDENCE.md`.
Result: no row is MET. G5.2 and G5.4 each lost one gap; G5.1, G5.5, G5.8 stay as they were and need the owner, a
running artifact or a real browser.

Readings taken (CTO clarifications d/e): (1) a lost response or a 5xx is "not confirmed" and a 4xx is "nothing
saved" (the attendance commit's own rule, `isIndeterminate`); (2) the new history read is an opt-in query flag on
the existing route, not a new operation, so no operation id, catalogue entry or capability is added; (3) the
enabled-screen set of G5.1 is the owner's; the matrix's "every non-ABSENT route" reading is kept as a working list only.

Clause: INV-UX-/INV-TRUTH- family ("saved only with a server receipt", UX_SPEC "Committed requires authoritative
receipt"); no clause id was added. For the attendance history read the clause is NEW-CLAUSE: "a read of an
append-only record exposes every version, tenant and school scoped, on request".

## G5.2 "Saved only with server receipt; honest local-only loss/RPO/revocation boundary"

Old verdict PARTIAL (only attendance). Detected on this tree: the grade draft screen already had the behaviour and
the finance dialog did not (it toasted "Failed to record payment: <message>" on a dropped response although the
payment may exist, and never said typed input is page-local).

Built (finance), commit `7a3050dcfe`: `apps/portal/src/components/fees/RecordPaymentDialog.tsx` with
`record-payment-outcome.ts` and `record-payment-receipt.tsx`: "Not recorded until the server confirms it." while
sending; "Not confirmed yet: this payment may or may not have been recorded" after a network drop or 5xx (same
`payment_reference` on retry); a 4xx is shown as a refusal; a page-local notice.
Proved (grades, behaviour existed): `src/tests/pages/grades/g52-commit-receipt.test.tsx`.
Proved (finance): `src/tests/components/fees/g52-record-payment-receipt.test.tsx`.

- Sentence 1 ("Saved only with a server receipt"): both new tests, pending state then the 2xx receipt.
- Sentence 2, lost response and device-loss parts: the unknown-outcome and retry-same-intent tests, and the
  page-local / same-tab reload tests.
- Not covered: the revocation boundary is not stated on any commit screen; revocation is proved only at the data
  level by G5.8 (`g5-8-shared-device-purge.test.tsx`). Existing attendance assertions pin the attendance notice
  text, so it was not reworded.

Swept (same defect shape): `components/owner/billing/RecordPaymentDialog.tsx` (platform subscription billing,
not the school's payment record) and `components/fees/ManualPaymentDialog.tsx` (reached from `/parent/fees`, ABSENT in
the release route table). Not changed. The unrouted `pages/GradeEntry.tsx` (`useGradeEntry`) was not changed.
New verdict: PARTIAL (revocation-boundary sentence).

## G5.4 "Unmarked configured attendance sessions, deliberate bulk, roster drift and append-only correction"

Old verdict PARTIAL. Built, commit `b2cb4586ce`: `GET /attendance/configured-sessions/{id}/commit?include_history=true`
adds `marks.data[].versions` (`version_no`, `status`, `recorded_at`; version 1 is the commit mark, oldest first).
Test: `backend/src/attendance/G5.4.attendance-version-history.spec.ts` (6 tests).
Wire-shape changes (additive, openapi and Dart SDK NOT regenerated, CTO regenerates): new optional query
`include_history` on that route; new optional response field `marks.data[].versions[]`. Default response unchanged.
Covers: "append-only correction" read-back. Still open: the school's signed attendance policy (owner), the enabled
bulk path (no policy source; V1 keeps it denied), the 50-learner portal commit on a device (Q:61).
New verdict: PARTIAL.

## G5.5 "Navigation/deep links are current-capability/profile/resource scoped and cannot publish a candidate feature"

Old verdict PARTIAL. Re-run: backend census `Tests:       6 passed, 6 total`, portal `Tests  11 passed (11)`. The
census already derives server-side rejection from every compiled binding. Nothing was built: the remaining gap
(signed projection end to end, revoked scope, against a running artifact) needs the staging stack.
CTO: run the signed-projection journey on the staging portal against the staging backend artifact (a running artifact
is the part no local spec can supply); the in-process HTTP proof of the enforcing runtime is
`backend/src/common/guards/release-enforce-answers.e2e.spec.ts` (see `docs/evidence/release-enforce-answers-20261127.md`). New verdict: PARTIAL (NEEDS_STAGING).

## G5.8 "Logout/tenant switch/revocation handles protected cached data and unsynced intent under an approved custody/recovery policy"

Old verdict PARTIAL. Re-run: `Tests  10 passed (10)`. Unsaved-input disclosure now exists on the attendance, grade
draft and finance payment screens; "every enabled journey screen" cannot be checked until G5.1 gives the list.
`APPROVED_CUSTODY_POLICY` is the owner's; the real-browser run needs a browser. New verdict: PARTIAL.

## G5.1 "Every enabled screen has the complete state matrix"

Old verdict NOT_MET. Detected still true: `grep -n ENABLED apps/portal/src/routes/release-profile-routes.ts` finds no
ENABLED entry. Needs an owner decision, not a code change. Question and candidates:
(A) enabled = every non-ABSENT route (511 routes, the matrix's working reading): largest list, 480 pages of scenarios.
(B) enabled = routes that serve a list A operation of FIRST_SCHOOL_PORTAL_V1: smallest, needs the route-to-operation map.
(C) the owner names the V1 journeys (attendance, grades, finance first): cheapest, then per-journey scenarios.
New verdict: NOT_MET. Afterwards a worker runs normal/adverse/recovery per screen in a production-mode build (browser).
