# Source review and corrected interpretations

These are static source findings, not database state or runtime/release evidence.

## Tables: ten reviewed rows

- comm_dispatch_audiences: backend/src/communication/outbox/comm-dispatch-capability.guard.ts:47. Communication dispatch. If empty, every new dispatch audience lookup is refused before any dispatch effect; no audience reservation/creation API was found.
- comm_dispatch_audience_members: backend/src/communication/outbox/comm-dispatch-audience.helper.ts:56. Communication audience materialisation. If empty, the selected audience resolves no member links and hence no recipients; no school member-materialisation writer was found.
- comm_quiet_hours_policies: backend/src/communication/cross-cutting/comm-quiet-hours.helper.ts:133. SMS/outbox provider dispatch. If empty, evaluateQuietHours(null) suppresses with QUIET_HOURS_POLICY_NOT_SIGNED (:96-97), rather than choosing a default window.
- research_capability_grants: backend/src/university/university-research-capability.service.ts:32. University research ethics/supervisor/result/examiner and purpose-grant issuance. If empty, holdsCapability is false and requireCapability throws RESEARCH_AUTHORITY_MISSING (:66-69). The existing research_data_grants writer grants a different purpose and does not populate this authority store.
- research_family_activations: backend/src/university/university-research-authority.helper.ts:137. University research authority status. If empty, loadActivatedFamilies returns []; authorityStatusView evaluates each action without an activated family; these are pending-authority actions, not enabled first-school operations.
- examiner_rules: backend/src/university/university-research-examiner.service.ts:98. University research examiner appointment. If empty, appointment passes a null rule into toExaminerRule/evaluateExaminerAppointment; cannot use a school-approved examiner policy. Exact refusal requires evaluator trace.
- decision_vocabularies: backend/src/university/university-research-decision.service.ts:109. University research defence and decision issuance. If empty, the school/programme vocabulary prerequisite is missing; issue refuses rather than issuing an unbound label (service contract :37-44).
- staff_research_qualifications: backend/src/university/research-supervisor-facts.helper.ts:44. University research supervisor assignment. If empty, the candidate has no evidenced qualifications in supervisionVerdict; eligibility evaluation receives an empty qualification list, not a seeded default.
- supervisor_conflict_declarations: backend/src/university/research-supervisor-facts.helper.ts:48. University research supervisor and examiner appointment. If empty, no declared conflicts are supplied to the evaluator; this alone does not guarantee refusal. A missing declaration ceremony is not evidence of a safe policy.
- research_panel_members: backend/src/university/university-research-review.helper.ts:102. University research proposal review/panel authority. If empty, findLivePanelRow returns null, so no panel membership can establish review authority. Existing project, data-purpose and capability grants are different records.

## Corrections to tempting conclusions

- auth.audit_log_entries is provider-owned; absence of an application writer is not an unbuilt school feature.
- student_enrollments has non-test creators (students-create-helpers.service.ts:185; students-enroll-ops.service.ts:182; enrollment-promotion-writer.ts:100). It is therefore NOT in the literal no-writer list. Whether those writers are enabled is a distinct release-admission question; the earlier supervising finding was explicitly about enabled writers, not all writers. This audit does not close that mismatch.
- research_data_grants has a governed purpose-grant writer; it is not research_capability_grants. Research grant.issue depends on an authority row no scanned creator produces, so the data-grant endpoint cannot bootstrap its own authority.
- backend/prisma/applied-ddl.sql is schema material, not an executable backend reader. It was excluded after the first extraction showed a hostel_rooms false candidate.
- Historic portal-release-calls locations can drift. For example its activation-offers hit in platform-tenant-lifecycle.ts:150 now reads a provisioning intent. Current direct transport extraction is retained separately; historic import chains are hints, never proof of current callers.
- The requested generated-name detector yields 48 list A handler candidates. Of its first ten, nine have actual path/wrapper calls and only one retains the no-portal-call claim. Do not build duplicate screens from name absence alone.
- Academic publication policy drafts/sign exist at academic-publication-policy.controller.ts:67/:83, with a school capability at :49, but no academic-publication/policy substring or generated policy operation name was found in portal source. These source operations are not among the literal list A release bindings; they need a catalogue/admission decision as well as UI wiring, not a new backend implementation assumed missing by name.

## Complete fresh missing-handler binding index

- GET /api/v1/platform/performance: apps/portal/src/hooks/usePlatformPerformance.ts:62
- GET /api/v1/tvet/competency-rule-versions/:param: apps/portal/src/hooks/useTvet/competencyAttempts.ts:59
- GET /api/v1/tvet/students/:param/units/:param/attempts: apps/portal/src/hooks/useTvet/competencyAttempts.ts:79
- GET /api/v1/tvet/accommodations: apps/portal/src/hooks/useTvet/competencyAttempts.ts:99
- GET /api/v1/tvet/students/:param/awards/decisions: apps/portal/src/hooks/useTvet/competencyAwards.ts:60
- GET /api/v1/analytics/risk/scores: apps/portal/src/lib/api/analytics/risk-and-advanced.ts:74
- GET /api/v1/analytics/risk/scores/:param: apps/portal/src/lib/api/analytics/risk-and-advanced.ts:85
- GET /api/v1/communication/capabilities: apps/portal/src/lib/api/comm-safety.ts:127
- POST /api/v1/communication/notifications/bulk: apps/portal/src/lib/api/communication/integrations-and-workflows.ts:180
- GET /api/v1/grades/transcripts/requests: apps/portal/src/lib/api/grades/reports.ts:30
- POST /api/v1/grades/transcripts/requests: apps/portal/src/lib/api/grades/reports.ts:57
- PATCH /api/v1/grades/transcripts/requests/:param: apps/portal/src/lib/api/grades/reports.ts:68
- GET /api/v1/grades/mean-scores: apps/portal/src/lib/api/grades/reports.ts:157
- POST /api/v1/grades/mean-scores/compute: apps/portal/src/lib/api/grades/reports.ts:170
- GET /api/v1/grades/list: apps/portal/src/lib/api/grades/reports.ts:204
- GET /api/v1/hod/department/:param/analytics/mean-scores: apps/portal/src/lib/api/hod/analytics.ts:111
- POST /api/v1/platform/custom-reports: apps/portal/src/lib/api/platform/directory-and-reports.ts:181
- POST /api/v1/platform/custom-reports/:param/run: apps/portal/src/lib/api/platform/directory-and-reports.ts:207
- POST /api/v1/security/login-attempts: apps/portal/src/lib/api/sessions/mfa-and-devices.ts:166
- GET /api/v1/storage/list: apps/portal/src/lib/api/storage.ts:53
- POST /api/v1/university/course-registrations: apps/portal/src/lib/api/tertiary.ts:200
- PATCH /api/v1/university/course-registrations/:param/grade: apps/portal/src/lib/api/tertiary.ts:227
- GET /api/v1/university/transcripts/:param: apps/portal/src/lib/api/tertiary.ts:241
- POST /api/v1/consents/bulk-check: apps/portal/src/lib/consents/consentService.ts:127
- GET /api/v1/platform/feature-flags: apps/portal/src/lib/featureFlags.ts:136
- GET /api/v1/payments/status/:param: apps/portal/src/lib/payments/PaymentProvider/airtel-money-provider.ts:49, apps/portal/src/lib/payments/PaymentProvider/mpesa-provider.ts:66, apps/portal/src/lib/payments/PaymentProvider/mtn-momo-provider.ts:74
- GET /api/v1/reports/report-card-data/:param/:param: apps/portal/src/lib/pdf/pdf-generator/academic.ts:25
- GET /api/v1/reports/transcript-data/:param: apps/portal/src/lib/pdf/pdf-generator/academic.ts:134
- GET /api/v1/reports/timetable-data/:param: apps/portal/src/lib/pdf/pdf-generator/academic.ts:196
- GET /api/v1/reports/invoice-data/:param: apps/portal/src/lib/pdf/pdf-generator/invoice.ts:13
- POST /api/v1/students/:param/validate-option-group: apps/portal/src/lib/subjects.ts:178
- GET /api/v1/staff/:param/employment-transitions/current: apps/portal/src/pages/employment/employmentApi.ts:223

## Sample outcomes

{
  "tables": {
    "held": 10,
    "of": 10
  },
  "grants": {
    "held": 10,
    "of": 10
  },
  "calls_without_handler": {
    "held": 8,
    "of": 10
  },
  "handlers_without_screen": {
    "held": 1,
    "of": 10
  }
}

## Limits on completeness

All schema models and all extracted literals/call sites are retained without a size cutoff. Individual writer/authority/UX tracing is complete only for the reviewed subset. Unresolved entries are not asserted absent or safe; these prevent a DONE verdict. Static source routes omit composite/computed decorators and cannot prove registration or an enabled success path. No source claim here is a substitute for an owner decision or end-to-end school journey.
