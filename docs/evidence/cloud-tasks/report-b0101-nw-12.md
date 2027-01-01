# Report b0101 nw-12 (PARTIAL: 3 built here, 1 built elsewhere, 4 open)

Base: `origin/dev` f3fb68c07b (dev has moved since; not merged again). Branch: `feature/cloud-b0101-nw-12`. No backend, migration, catalogue or generated file changed, so gate [72] and the migration and wire-contract checks were not run.

## Items

- J164: not built here. The screen, menu entry and approver decisions are already on `feature/cloud-b0101-boarding-hr` (e2cc10e29a, not on dev: `/records/staff-assignments`).
- J166: done. `/platform-admin/offline-boundaries` (list, add, end). 4/4 tests. Commit "J166". Menu id `BP-TENANT-PROVISION-001`: the route asks only a live platform-operator grant, which holds that id (PROVISIONAL). Writer of the list: this screen. No test over the real guard chain was added (no backend change).
- J169: partly done, and switched off. `/records/report-card-delivery` (save draft, publish, list versions). 3/3 tests. The routes refuse everyone today (`recordBoundaryRoles` is empty and `isReportCardDeliveryLifecycleAdmitted()` returns false), so the screen is NOT FINAL and not usable. Left: retire the empty map (cloud default 21), admit the lifecycle, bind the approver, and a delivery observations screen with an issue picker.
- J170: not done. Needs the owner to name who may write the release operation catalogue. PROVISIONAL note in feature 39.
- J172: not done. Feature 43 (PROVISIONAL, O-43-1) says no operation writes `capture_capabilities`; nothing added.
- J173: not done. Needs a controller for `QuietHoursService`, a catalogue row with its own pending id, regenerated clients, then the tab and approve act.
- J174: done for the preparer. `/records/alumni-cost-approvals` (request, approve, revoke). 5/5 tests. Writer of the list: this screen.
- J176: not done. Needs grant and withdraw routes, the `alumni.event.feedback.grant` admission, a catalogue row with its own pending id, regenerated clients and the portal control.

## Gaps in what was built

- A named approver who lacks the preparer grant has no menu entry (J169, J174): no published id exists for that. Publishing one needs a catalogue row or a change to a reviewed allowlist.
- J174 acts ask no fresh step-up, against cloud default 2(b): the server controller carries no session factor (feature 47 CO-1). Backend follow-up.
- No test over the real route and guards, so bar points 2, 4 and 6 are not shown for these screens.
- J174 and J166 forms were written before their behaviour tests; only the route and menu test was seen failing first (all three screens).

## Two-person acts

| | J174 | J169 |
|---|---|---|
| Approve carries the reviewed version | yes: request id and stream version, `cost-approval.service.ts` approve; screen `AlumniCostApprovalsPage.tsx` | yes: `draft_id` and `base_version`, `report-card-delivery-policy.controller.ts` publish |
| Summary matches what applies | yes: the immutable request receipt is what is applied | yes: the stored draft (`report-card-delivery-lifecycle.service.ts`) |
| No author approves | `governed-policy-helper.ts` requireIndependentApprover | `report-card-delivery-governance.helper.ts` authorizeDeliveryDecision |
| Existing drafts have an author | receipts carry `actor_id` | drafts carry `prepared_by` |

## Checks on the final code

- Portal folders `pages/record-screens`, `pages/platform/offline-boundaries`, `components/navigation`, `tests/components/navigation`, `tests/capability-ids`, `tests/release`, `tests/wave-e`, `tests/portal-navigation`, `routes`: 841 passed, 8 failed. The same 8 fail on untouched `origin/dev` f3fb68c07b (`teacherEntries.declarations`, `attendance-wrappers.openapi`, `FR-010.prototypeModulesAbsent`, `portal-capability-id-census`).
- Portal typecheck: `portal diagnostic identities: 0 occurrences, 0 identities` / `PASS`.
- `unbounded-queries`: `PASS: 9630 backend files, 2074 findMany calls, zero unbounded`.
- `god-files`: `PASS: 8936 source files scanned with four per-tree floors`.
- Gates [36], [43], [44]: PASS.

## changed_assertions

- `FR-010.prototypeModulesAbsent.test.ts`: three bindings added to the exact list (J174, J166, J169). The test already fails on dev.
- `FR-010.everyBoundScreenEntry.test.tsx`: `/platform-admin/offline-boundaries` added to `NOT_IN_RELEASE_BUILD`.

## migration_numbers_needed

0.
