# Cloud builder: the missing code of these roadmap items
BASE branch: dev. Deliver branch: feature/cloud-b0101-nw-12. Commit and push after each item; no pull request.
Earlier work: dev already holds most of these items' code; check first that a listed part is still missing, and build only that. Billing finish and institution finish are built by others (feature/cloud-b0101-billing-finish, feature/cloud-b0101-institution-finish).
Rules: spec in features/ first. No edits to gates, checkers, allowlists, baselines or CI; no weakened test; no applicability cell set to APPLIES; a new operation cites its own pending id and is on no release list. A part that needs an owner, a live account or a key: build up to it, switched off, and name it. The repository is public: no secret or personal data anywhere.
Report file: docs/evidence/cloud-tasks/report-b0101-nw-12.md, one line per item: done or what is left, with the test result and commit.

## J164 — [needs_architecture] Supply the governed hr_staff_assignments lifecycle
- missing: No portal screen or menu entry calls staff/schools/:schoolId/hr-assignments (backend/src/staff/hr-staff-assignments.controller.ts:39)
- missing: No screen for the second person's approve act (employment.assignments) on POST decisions

## J166 — [needs_architecture] Supply the governed surface_offline_boundary lifecycle
- missing: No portal screen or menu entry calls platform/offline-boundaries (backend/src/offline/offline-boundary-admin.controller.ts:28)

## J169 — [needs_architecture] Supply the governed report_card_issue_deliveries lifecycle
- missing: No portal screen or menu entry calls report-cards/deliveries (policy drafts at backend/src/record-boundaries/report-cards/report-card-delivery-draft.controller.ts:51, policy versions and delivery controllers beside it)

## J170 — [waits] Supply the governed release_operation_catalogue lifecycle
- missing: No writer or lifecycle routes for release_operation_catalogue: only read at backend/src/release-control/release-control.helper.ts:136
- missing: No portal screen for the catalogue lifecycle

## J172 — [needs_architecture] Supply the governed capture_capabilities lifecycle
- missing: No write route for capture_capabilities (only read, backend/src/staff/work-leave/work-leave-capture.helper.ts:72)
- missing: Portal capture-settings screen is read-only: add enable/disable control and menu entry (apps/portal/src/lib/api/work-leave/time.ts:16)

## J173 — [needs_architecture] Supply the governed alumni_quiet_hours_policies lifecycle
- missing: No controller exposes QuietHoursService: no route to draft/publish alumni_quiet_hours_policies (backend/src/alumni/governed-policies/quiet-hours.service.ts:25)
- missing: No portal quiet-hours tab
- missing: No screen for the second person's approve act (quiet_hours and cost_owner)

## J174 — [needs_owner] Supply the governed alumni_cost_owner_approvals lifecycle
- missing: No portal screen or menu entry calls alumni/cost-owner-approvals, including its approve and revoke acts (backend/src/alumni/governed-policies/cost-approval.controller.ts:64)

## J176 — [needs_architecture] Supply the governed alumni_event_feedback_grants lifecycle
- missing: No route calls AlumniFeedbackGrantsService.choose (only consumer is POST alumni/events/:id/feedback, alumni-event-feedback.controller.ts:86): add grant and withdraw route
- missing: alumniPolicyPorts.admitted answers only directory_disclosure and cost_owner, so alumni.event.feedback.grant.change/.use are always refused (governed-policy-approver.binding.ts:15,85)
- missing: No portal control for a participant to grant or withdraw event feedback (apps/portal/src/lib/api/alumni-event-ops.ts:229 only posts feedback)
