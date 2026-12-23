# School-named approver grants, round 4 (2026-12-22)

Base of this round: `97bfc55314`, branch `feature/approver-grants-20261222`.

## Families the lifecycles ask for (FR-029, AC1)

Read from the report files and the port code of each branch (all read-only). "Listed before" means the
family was already on the list; "new" means this round adds it, spelled as the port passes it unless the
row says otherwise. Branch names are short for `feature/<name>-20261222`.

| Family | Port that asks | Branch | State |
|---|---|---|---|
| `staff_department`, `staff_subject_assignment`, `developmental_milestone` | `SCHOOL_RECORD_APPROVERS` | b86-wave-a1 | new |
| `student-achievement`, `student-certificate`, `sports-team-membership` | `LEARNER_RECORD_AUTHORITY.isNamedApprover` | b86-wave-a1 | new |
| `privacy.legal_hold` | locale-policy `NAMED_APPROVER` | b86-wave-a2 | new |
| `academic.subject_catalogue` | `SUBJECT_CATALOGUE_APPROVERS` | b86-wave-a2 | new; consumer drops `subject_catalogue` |
| `institution.programme` | `ACADEMIC_PROGRAMME_APPROVERS` | b86-wave-a2 | listed before; `academic_programme` already mapped |
| `analytics.participation_definition` | `ParticipationDefinitionApprover` | b86-wave-a2 | listed before |
| `security.entry_procedures` | `SECURITY_SCHOOL_APPROVERS` | b86-wave-b | listed before (branch already renamed) |
| `security.retention_policy` | `SECURITY_SCHOOL_APPROVERS` | b86-wave-b | new |
| `security.round_assignments` | `SECURITY_ROUND_APPROVERS` | b86-wave-b | listed before (branch already renamed) |
| `security.work_order_types`, `security.facility_safety` | `SECURITY_LIFECYCLE_AUTHORITY.hasNamedApprover` | b86-wave-b | listed before (port left unbound by the wave) |
| `operation_evidence_collection` | `OPERATION_EVIDENCE_COLLECTORS` | b86-wave-b | new |
| `report_card_delivery` | `REPORT_CARD_DELIVERY_APPROVERS` | b86-wave-b | new |
| `tvet.competency_rules`, `tvet.evidence_invalidation` | `TVET_PRODUCER_APPROVERS` | b86-wave-c1 | listed before; binding already maps `competency_rule_versions`, `competency_outcome_invalidations` |
| `tvet.assessor_qualifications` | `TVET_PRODUCER_APPROVERS` | b86-wave-c1 | new; binding maps `competency_assessor_qualifications` |
| `tvet.placement_records` | `TVET_PRODUCER_APPROVERS` | b86-wave-c1 | new; binding maps `placement_records` |
| `alumni.quiet_hours` | `ALUMNI_POLICY_PORTS.isNamedApprover` | b86-wave-c1 | listed before |
| `alumni.directory_disclosure`, `alumni.cost_owner` | `ALUMNI_POLICY_PORTS.isNamedApprover` | b86-wave-c1 | new |
| `alumni.metric_values`, `alumni.geography`, `alumni.journey`, `alumni.wire_prerequisite` | `NAMED_EVIDENCE_APPROVER` (no binding yet) | b86-wave-c1 | new; the binding maps `METRIC_VALUES`, `GEOGRAPHY`, `JOURNEY`, `WIRE_PREREQUISITE` |
| `university.research_panels`, `university.research_capabilities` | research panel writers | b86-wave-c2 | listed before |
| `decision_vocabularies`, `examiner_rules`, `supervision_rules`, `capstone_rules` | `PolicyApproverPort` | b86-wave-c2 | new (byte-identical to the block the branch added) |
| `tertiary.policy.` + `workload`, `section`, `browse`, `waitlist`, `registration`, `late_transition` | registration-policies writers | b86-wave-c2 | new (same block) |
| `staff_research_qualification`, `supervisor_conflict`, `lecturer_qualification`, `delivery_provider`, `achievement`, `prerequisite_waiver`, each also `.policy` and `.read` | `QualificationApproverPort` | b86-wave-c2 | new (same block) |
| `access.duty_conflicts` | `DUTY_RULE_AUTHORITY.isNamedApprover` | b86-wave-d | listed before |
| `communication.audience`, `communication.quiet_hours` | `COMM_SCHOOL_APPROVERS` (two modules) | b86-wave-d | new |
| `lms.external_resources`, `lms.guardian_access`, `lms.accommodations`, `lms.discussion_policy`, `lms.completion_evidence` | LMS `NamedApproverPort`, `NamedLmsApproverPort`, `LmsEvidenceAuthority` | lms-wiring | listed before |
| `lms.transfer_limits`, `lms.measurement_evidence`, `lms.media_representations` | same | lms-wiring | new (same position as on that branch) |
| `lms.discussion_holds`, `lms.discussion_retention`, `lms.offline_quiz_proofs` | LMS governed records | lms-wiring | new |
| `attendance_session`, `attendance_unit`, `attendance_qr`, `attendance_remark`, `attendance_capture`, `attendance_card_revocation` | `TertiaryAttendanceApprovers` | tertiary-attendance-rebuilt | new |
| `tertiary_attendance_capability_grant`, `tertiary_attendance_rule` | attendance lifecycle services | tertiary-attendance-rebuilt | new |
| `quiz.policy`, `quiz.accommodation` | `LmsQuizNamedApproverPort` | quiz-one-stack-rebuilt | new |
| `FINANCE_SUPPLIER`, `FINANCE_PURCHASE_ORDER` | `PROCUREMENT_APPROVER_PORT` | module-build-finance | new |
| `national_exam_result`, `evidence_hold` | `SCHOOL_RECORD_AUTHORITY` | nb-platform-ops | new |

69 families are new; the list holds 113. None of the earlier 44 is renamed or removed.

### Asked for, and not a school family (no wave waits on this list for them)

`platform.security_profile`, `platform.redirect_allowlist`, `release.profile_cells`,
`release.cohort_membership`, `institution_schema_variants`, `jurisdiction_profiles`,
`operation_catalogue_entry`, `lms_capability_profile`. They are platform, release or capability
authorities. Drafter, preparer and capability ports (for example `mayDraftSchoolRules`,
`canPreparePolicy`, `WORK_LEAVE_GRANTS`) are not approver families either.

### Recorded tensions

- `lms.discussion_holds` and `lms.discussion_retention`: LMS round 4 asks for them; round 1 and standing
  answer A5 say discussion holds and retention wait for the owner or counsel. They are listed because the
  brief requires every family asked for. Listing admits nothing.
- Round 1 listed `university.waivers`, `university.conflict_clearance`, `university.provider_admission`,
  `university.prior_achievement` and `university.qualification_verification` from the decision pages. No
  port asks for them; wave c2 asks for `prerequisite_waiver`, `supervisor_conflict`, `delivery_provider`,
  `achievement`. Whether these are the same decisions is not proven, so both stay.

## Red and green (AC1)

Before the list change, `jest src/approver-grants/approver-grants-families.spec.ts --maxWorkers=2`:
`Tests: 69 failed, 37 passed, 106 total` (each failure `APPROVER_FAMILY_UNKNOWN`).
After: `Tests: 106 passed, 106 total`.
Real schema (`node --test docs/evidence/approver-grants-persistence.test.mjs`):
`PASS family persistence: 113 closed families through the canonical issuer`, `tests 6, pass 6, fail 0`.
