# School-named approver grants, round 4 (2026-12-22)

Base of this round: `97bfc55314`, branch `feature/approver-grants-20261222`.

## Families the lifecycles ask for (FR-029, AC1)

Read from the report files and the port code of each branch (all read-only). The names follow the
binding family table of the round 4 brief. "Listed before" means the family was already on the list.
Branch names are short for `feature/<name>-20261222`.

| Family | Port that asks | Branch | State |
|---|---|---|---|
| `staff_department`, `staff_subject_assignment`, `developmental_milestone` | `SCHOOL_RECORD_APPROVERS` | b86-wave-a1 | new |
| `student-achievement`, `student-certificate`, `sports-team-membership` | `LEARNER_RECORD_AUTHORITY.isNamedApprover` | b86-wave-a1 | new |
| `privacy.legal_hold` | locale-policy `NAMED_APPROVER` | b86-wave-a2 | new |
| `academic.subject_catalogue` | `SUBJECT_CATALOGUE_APPROVERS` | b86-wave-a2 | new; the port's constant says `subject_catalogue` and must map to it |
| `institution.programme` | `ACADEMIC_PROGRAMME_APPROVERS` | b86-wave-a2 | listed before; `academic_programme` already mapped |
| `analytics.participation_definition` | `ParticipationDefinitionApprover` | b86-wave-a2 | listed before |
| `security.entry_procedures` | `SECURITY_SCHOOL_APPROVERS` | b86-wave-b | listed before (branch already renamed) |
| `security.retention_policy` | `SECURITY_SCHOOL_APPROVERS` | b86-wave-b | new |
| `security.round_assignments` | `SECURITY_ROUND_APPROVERS` | b86-wave-b | listed before (branch already renamed) |
| `security.work_order_types`, `security.facility_safety` | `SECURITY_LIFECYCLE_AUTHORITY.hasNamedApprover` | b86-wave-b | listed before (port left unbound by the wave) |
| `operation_evidence_collection` | `OPERATION_EVIDENCE_COLLECTORS` | b86-wave-b | new |
| `report_card_delivery` | `REPORT_CARD_DELIVERY_APPROVERS` | b86-wave-b | new |
| `tvet.competency_rules`, `tvet.evidence_invalidation` | `TVET_PRODUCER_APPROVERS` | b86-wave-c1 | listed before; the binding maps `competency_rule_versions`, `competency_outcome_invalidations` |
| `competency_assessor_qualifications`, `placement_records` | `TVET_PRODUCER_APPROVERS` | b86-wave-c1 | new; the binding's map needs both entries |
| `alumni.quiet_hours` | `ALUMNI_POLICY_PORTS.isNamedApprover` | b86-wave-c1 | listed before |
| `alumni.directory_disclosure`, `alumni.cost_owner` | `ALUMNI_POLICY_PORTS.isNamedApprover` | b86-wave-c1 | new; the binding's map needs both entries |
| `METRIC_VALUES`, `GEOGRAPHY`, `JOURNEY`, `WIRE_PREREQUISITE` | `NAMED_EVIDENCE_APPROVER` (no binding yet) | b86-wave-c1 | new |
| `university.research_panels`, `university.research_capabilities` | research panel writers | b86-wave-c2 | listed before |
| `access.duty_conflicts` | `DUTY_RULE_AUTHORITY.isNamedApprover` | b86-wave-d | listed before |
| `communication.audience`, `communication.quiet_hours` | `COMM_SCHOOL_APPROVERS` (two modules) | b86-wave-d | new |
| `lms.external_resources`, `lms.guardian_access`, `lms.accommodations`, `lms.discussion_policy`, `lms.completion_evidence` | LMS `NamedApproverPort`, `NamedLmsApproverPort`, `LmsEvidenceAuthority` | lms-wiring | listed before |
| `lms.transfer_limits`, `lms.measurement_evidence`, `lms.media_representations` | same | lms-wiring | new (same position as on that branch) |
| `lms.discussion_holds`, `lms.discussion_retention`, `lms.offline_quiz_proofs` | LMS governed records | lms-wiring | new |
| `attendance_session`, `attendance_unit`, `attendance_qr`, `attendance_remark`, `attendance_capture`, `attendance_card_revocation` | `TertiaryAttendanceApprovers` | tertiary-attendance-rebuilt | new |
| `tertiary_attendance_capability_grant`, `tertiary_attendance_rule` | attendance lifecycle services | tertiary-attendance-rebuilt | new |
| `national_exam_result`, `evidence_hold` | `SCHOOL_RECORD_AUTHORITY` | nb-platform-ops | new |
| `employment.assignments` | assignment history (`assignment-history.service.ts:15`) | boarding, `35b033afa7` | new |
| `quiz.policy`, `quiz.accommodation` | `LmsQuizNamedApproverPort` | quiz-one-stack-rebuilt | new; NOT in the brief's table |
| `FINANCE_SUPPLIER`, `FINANCE_PURCHASE_ORDER` | `PROCUREMENT_APPROVER_PORT` | module-build-finance | new; NOT in the brief's table |

42 families are new; the list holds 86. None of the earlier 44 is renamed or removed.

Not added here, on purpose:

- Wave c2's 28 university names (`decision_vocabularies` to `prerequisite_waiver.read`) arrive with that
  branch's own copy of the list. Its report says 29; its diff of the list adds 28.
- `boarding.welfare.assignments` and `boarding.placement.assignments`: the port maps them to the listed
  `boarding.welfare_assignments` and `boarding.placement_assignments` (wave c2 job).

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
  `achievement`. Whether these are the same decisions is not proven.

## Exit, erasure and grant transitions (FR-025)

- `backend/src/auth/principal-exit-fence.helper.ts`: the fence first asks its own grant store whether the
  leaver holds a nomination at that school, ends live and scheduled ones by appending
  (`endNominations`), and keeps every nomination out of the update loop. The filter matters for a
  nomination withdrawn earlier: its row stays `ACTIVE` and the ending has a different intent.
- `backend/src/gdpr/gdpr-canonical-membership.helper.ts`: erasure ends the nominations first. An erased
  person who is also the actor is refused with `APPROVER_SELF_NAMING` while they hold one.
- `backend/src/auth/principal-grant-transitions.service.ts`: a revoke, narrow or reinstate aimed at a
  nomination id answers `APPROVER_NOMINATION_WITHDRAW_ONLY`. Before, it answered
  `ACCESS.GRANT.CEILING_EXCEEDED` (not a database error, as round 3 had assumed). The authorized grant is
  checked too: where the delegable set held the operation, the revoke went on to update the row.

## Routes (FR-030 to FR-032)

`ApproverGrantsHttpModule` (not imported by any module): `GET` and `POST`
`/access/schools/:organizationId/approvers`, `POST .../:id/withdrawals`. Who may call: a live
`school_administrator` grant at exactly that school (FR-020); writes also need step-up. No request field
names a school or tenant. A release runtime refuses all three through the two global release guards.

## A published duty rule and a nomination (verifier finding F1, HIGH)

The nomination store's duty read returned recorded pairs only, overriding the grant store's read. It now
returns the recorded pairs (still refused past 200) plus the grant store's own read. On this branch that
read is the recorded pairs; on wave d's branch it also reads the published platform and school rules, so
those apply to nominations once joined. The verifier's probe cannot pass on this branch alone, which has
no published-rule tables.

## Call sites that ask without a transaction (owners' files, not edited)

Read at the heads of 2026-12-22 evening. These ports have no parameter for a transaction:

- finance: `finance/procurement-governance-contract.helper.ts:20` (publish writes on the answer);
- quiz: `assessments/lms-quiz-named-approver.port.ts:10` (approval writes on it);
- tertiary attendance: `tertiary-attendance/tertiary-attendance-policy.helper.ts:31`;
- platform operations: `release-control/governed/governed.ports.ts:34`
  (`school-record-authority.ts:22` publishes on it);
- report-card delivery (wave b) runs serializable transactions, which the adapter refuses: its binding
  must not pass them.

Wave d's duty decisions and both communication writes, wave a2's subject catalogue and legal hold, and
wave c1's ports now pass their transaction.

## Red and green (AC1)

- First table (commit `49e2a97f5d`, spellings replaced since): `69 failed, 37 passed, 106 total`, then
  `106 passed`.
- Binding table: before the names were listed, `10 failed, 65 passed, 75 total` (the seven unlisted names
  and three rows whose "other family" was one of them); after, `Tests: 75 passed, 75 total`.
- Real schema (`node --test docs/evidence/approver-grants-persistence.test.mjs`):
  `PASS family persistence: 86 closed families through the canonical issuer`, `tests 6, pass 6, fail 0`.
  Hyphenated and upper-case names are stored as spelled; no migration was needed.
