/**
 * INV-AUTHZ-566: the release list and the release catalogue cite registered
 * release rows. No admission step reads the requirement register, so the
 * hand-written list and the catalogue are held to it here. The register and the
 * release profile are read, never written.
 */
import { ServiceUnavailableException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LIST_A_OPERATION_IDS } from '../auth/role-grants/first-school-role.catalogue';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import {
  assertRequirementAdmitted,
  type IdentityRequirementId,
} from '../identity/identity-requirement-gate';
import { resolveStagingReleaseAdmission } from '../release-authority/staging-boot-policy.loader';
import {
  reachableIds,
  releaseLists,
} from './release-catalogue-excluded-family.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from './release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

/**
 * Operations whose requirement has no register row yet (supervisor ruling on
 * question 13, 2026-12-23). `ledger` is the blocks-main row: this list MUST be
 * empty before main. The owner registers the rows; no one else does. A row
 * leaves this list in the change that registers its requirement.
 */
const PENDING_REGISTRATION = [
  // PENDING REGISTRATION: the publisher's list of approved, unpublished grades
  // (feature 01 FR-022). Ledger BM-242. Reason: no registered id covers a read
  // of unpublished versions; the publish row is on list A and would grow it.
  // Review: verifier report to be named at the join (this cloud build:
  // docs/evidence/cloud-reports/b1229-grade-first-publish-report.json)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'publication.grade.awaiting.read',
    requirement: 'BP-GRADE-PUBLICATION-LIST-001',
    binding: 'GET /api/v1/academic-publication/grades/awaiting-publication',
    ledger: 'BM-242',
  },
  {
    operation: 'identity.invitation.reissue',
    requirement: 'BP-INVITATION-REISSUE-001',
    binding: 'POST /api/v1/identity/invitations/:id/reissue',
    ledger: 'BM-041',
  },
  {
    operation: 'identity.recovery_link.issue',
    requirement: 'BP-IDENTITY-RECOVERY-ASSIST-001',
    binding: 'POST /api/v1/identity/users/:userId/recovery-link',
    ledger: 'BM-041',
  },
  {
    operation: 'signup.intent.bootstrap',
    requirement: 'BP-TENANT-SELF-SIGNUP-001',
    binding: 'POST /api/v1/practice/signup/bootstrap',
    ledger: 'BM-041',
  },
  {
    operation: 'signup.intent.resume',
    requirement: 'BP-TENANT-SELF-SIGNUP-001',
    binding: 'GET /api/v1/practice/signup/resume',
    ledger: 'BM-041',
  },
  {
    operation: 'signup.person.register',
    requirement: 'BP-TENANT-SELF-SIGNUP-001',
    binding: 'POST /api/v1/practice/signup/register',
    ledger: 'BM-041',
  },
  {
    operation: 'signup.person.confirm',
    requirement: 'BP-TENANT-SELF-SIGNUP-001',
    binding: 'POST /api/v1/practice/signup/confirm',
    ledger: 'BM-041',
  },
  {
    operation: 'signup.school.open',
    requirement: 'BP-TENANT-SELF-SIGNUP-001',
    binding: 'POST /api/v1/practice/signup/school',
    ledger: 'BM-041',
  },
  // PENDING REGISTRATION: hire an existing member (BM-070), one requirement.
  // Reason: no register row names hiring an existing member.
  // Ledger BM-070. Review file: merge-receipts/verifier-projection-follow-ups-645b28868a.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'employment.existing_member.candidates.read',
    requirement: 'BP-EMPLOYMENT-HIRE-001',
    binding: 'GET /api/v1/schools/:organizationId/staff-candidates',
    ledger: 'BM-070',
  },
  {
    operation: 'employment.existing_member.hire',
    requirement: 'BP-EMPLOYMENT-HIRE-001',
    binding: 'POST /api/v1/schools/:organizationId/staff-records',
    ledger: 'BM-070',
  },
  {
    operation: 'progression.policy.version.draft',
    requirement: 'BP-PROGRESSION-POLICY-001',
    binding: 'POST /api/v1/progression/policy-versions',
    ledger: 'BM-111',
  },
  {
    operation: 'progression.policy.version.approve',
    requirement: 'BP-PROGRESSION-POLICY-001',
    binding: 'POST /api/v1/progression/policy-versions/:id/approve',
    ledger: 'BM-111',
  },
  {
    operation: 'progression.policy.versions.list',
    requirement: 'BP-PROGRESSION-POLICY-001',
    binding: 'GET /api/v1/progression/policy-versions',
    ledger: 'BM-111',
  },
  {
    operation: 'progression.policy.version.read',
    requirement: 'BP-PROGRESSION-POLICY-001',
    binding: 'GET /api/v1/progression/policy-versions/:id',
    ledger: 'BM-111',
  },
  // PENDING REGISTRATION: the cohort-to-section link (feature 96 FR-013.a), one
  // requirement. Reason:
  // supervisor ruling 2026-12-23, owner confirms before main
  // Review file: merge-receipts/verifier-section-link-pending-id-b3695919f9.json
  // Ledger BM-147 (the selector finding), which replaces the ruling in BM-133:
  // no release selector reads a disabled marker, so a list A requirement would
  // enable these rows.
  {
    operation: 'enrolment.cohort_section_link.draft',
    requirement: 'BP-ENROLMENT-SECTION-LINK-001',
    binding:
      'POST /api/v1/enrolment/schools/:organizationId/cohort-section-links',
    ledger: 'BM-147',
  },
  {
    operation: 'enrolment.cohort_section_link.publish',
    requirement: 'BP-ENROLMENT-SECTION-LINK-001',
    binding:
      'POST /api/v1/enrolment/schools/:organizationId/cohort-section-links/:linkId/publication',
    ledger: 'BM-147',
  },
  {
    operation: 'enrolment.cohort_section_link.list',
    requirement: 'BP-ENROLMENT-SECTION-LINK-001',
    binding:
      'GET /api/v1/enrolment/schools/:organizationId/cohort-section-links',
    ledger: 'BM-147',
  },
  {
    operation: 'enrolment.cohort_section_link.section_options',
    requirement: 'BP-ENROLMENT-SECTION-LINK-001',
    binding:
      'GET /api/v1/enrolment/schools/:organizationId/cohort-section-links/section-options',
    ledger: 'BM-147',
  },
  // PENDING REGISTRATION: naming an approver and granting a school capability
  // (BM-139, feature 30 FR-039), one requirement. Reason: no registered id fits:
  // the grant ids are on list A, the list read has no row, and 0420 is a check.
  // Review: merge-receipts/verifier-named-capability-pending-id-4cd1086150.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'access.named_approver.read',
    requirement: 'BP-NAMED-CAPABILITY-001',
    binding: 'GET /api/v1/access/schools/:organizationId/approvers',
    ledger: 'BM-139',
  },
  {
    operation: 'access.named_approver.issue',
    requirement: 'BP-NAMED-CAPABILITY-001',
    binding: 'POST /api/v1/access/schools/:organizationId/approvers',
    ledger: 'BM-139',
  },
  {
    operation: 'access.named_approver.withdraw',
    requirement: 'BP-NAMED-CAPABILITY-001',
    binding:
      'POST /api/v1/access/schools/:organizationId/approvers/:id/withdrawals',
    ledger: 'BM-139',
  },
  {
    operation: 'access.school_capability.issue',
    requirement: 'BP-NAMED-CAPABILITY-001',
    binding: 'POST /api/v1/access/schools/:organizationId/capabilities',
    ledger: 'BM-139',
  },
  {
    operation: 'access.school_capability.withdraw',
    requirement: 'BP-NAMED-CAPABILITY-001',
    binding:
      'POST /api/v1/access/schools/:organizationId/capabilities/:id/withdrawals',
    ledger: 'BM-139',
  },
  // PENDING REGISTRATION: the by-id assessment read (BM-241, feature 01
  // FR-004). Reason: the draft requirement is on list A, so citing it would put
  // the read in a release root that only the owner's signed profile may widen.
  // Review: merge-receipts/verifier-983-reds-fix.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'assessments.assessment.read',
    requirement: 'BP-ASSESSMENT-READ-001',
    binding: 'GET /api/v1/assessments/:id',
    ledger: 'BM-241',
  },
  // PENDING REGISTRATION: governed staff and milestone record versions
  // (feature 62 SR-001). Ledger BM-236. Reason: SR-001 is a feature-spec row,
  // not a row of the product requirement register, and no registered id is
  // borrowed; the routes stay disabled.
  // Review: merge-receipts/verifier-wave-a1-delta2.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'staffing.department_membership.version.draft',
    requirement: 'SR-001',
    binding:
      'POST /api/v1/staffing/schools/:organizationId/department-memberships/versions',
    ledger: 'BM-236',
  },
  {
    operation: 'staffing.department_membership.version.publish',
    requirement: 'SR-001',
    binding:
      'POST /api/v1/staffing/schools/:organizationId/department-memberships/versions/:versionId/publication',
    ledger: 'BM-236',
  },
  {
    operation: 'staffing.department_membership.version.list',
    requirement: 'SR-001',
    binding:
      'GET /api/v1/staffing/schools/:organizationId/department-memberships/versions',
    ledger: 'BM-236',
  },
  {
    operation: 'staffing.subject_assignment.version.draft',
    requirement: 'SR-001',
    binding:
      'POST /api/v1/staffing/schools/:organizationId/subject-assignments/versions',
    ledger: 'BM-236',
  },
  {
    operation: 'staffing.subject_assignment.version.publish',
    requirement: 'SR-001',
    binding:
      'POST /api/v1/staffing/schools/:organizationId/subject-assignments/versions/:versionId/publication',
    ledger: 'BM-236',
  },
  {
    operation: 'staffing.subject_assignment.version.list',
    requirement: 'SR-001',
    binding:
      'GET /api/v1/staffing/schools/:organizationId/subject-assignments/versions',
    ledger: 'BM-236',
  },
  {
    operation: 'institution.milestone_definition.version.draft',
    requirement: 'SR-001',
    binding:
      'POST /api/v1/institution/schools/:organizationId/pre-primary/milestone-definitions/versions',
    ledger: 'BM-236',
  },
  {
    operation: 'institution.milestone_definition.version.publish',
    requirement: 'SR-001',
    binding:
      'POST /api/v1/institution/schools/:organizationId/pre-primary/milestone-definitions/versions/:versionId/publication',
    ledger: 'BM-236',
  },
  {
    operation: 'institution.milestone_definition.version.list',
    requirement: 'SR-001',
    binding:
      'GET /api/v1/institution/schools/:organizationId/pre-primary/milestone-definitions/versions',
    ledger: 'BM-236',
  },
  // PENDING REGISTRATION: governed learner record versions (feature 03
  // FR-011). Ledger BM-236. Reason: FR-011 is a feature-spec row, not a row of
  // the product requirement register, and no registered id is borrowed; the
  // routes stay disabled.
  // Review: merge-receipts/verifier-wave-a1-delta2.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'learner.achievement_record.version.draft',
    requirement: 'FR-011',
    binding: 'POST /api/v1/learner-records/student-achievement/versions',
    ledger: 'BM-236',
  },
  {
    operation: 'learner.certificate_record.version.draft',
    requirement: 'FR-011',
    binding: 'POST /api/v1/learner-records/student-certificate/versions',
    ledger: 'BM-236',
  },
  {
    operation: 'learner.team_membership_record.version.draft',
    requirement: 'FR-011',
    binding: 'POST /api/v1/learner-records/sports-team-membership/versions',
    ledger: 'BM-236',
  },
  {
    operation: 'learner.record.version.publish',
    requirement: 'FR-011',
    binding:
      'POST /api/v1/learner-records/:family/versions/:versionId/publication',
    ledger: 'BM-236',
  },
  {
    operation: 'learner.record.version.list',
    requirement: 'FR-011',
    binding: 'GET /api/v1/learner-records/:family/versions',
    ledger: 'BM-236',
  },
  // PENDING REGISTRATION: school publication policy template, draft and sign
  // (J004). Ledger BM-242. Reason: the only register row for these acts is on
  // list A, and citing it would grow the practice release root.
  // Review: verifier report to be named at the join (this cloud build:
  // docs/evidence/cloud-reports/b1229-b3-enrol-setup-records-report.json)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'publication.policy.template.read',
    requirement: 'BP-ASSESSMENT-POLICY-TEMPLATE-001',
    binding: 'GET /api/v1/academic-publication/policy/template',
    ledger: 'BM-242',
  },
  {
    operation: 'publication.policy.pending.read',
    requirement: 'BP-ASSESSMENT-POLICY-PENDING-001',
    binding: 'GET /api/v1/academic-publication/policy/drafts/pending',
    ledger: 'BM-242',
  },
  {
    operation: 'publication.policy.draft.create',
    requirement: 'BP-ASSESSMENT-POLICY-DRAFT-001',
    binding: 'POST /api/v1/academic-publication/policy/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'publication.policy.sign',
    requirement: 'BP-ASSESSMENT-POLICY-SIGN-001',
    binding: 'POST /api/v1/academic-publication/policy/drafts/:id/sign',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: communication audiences and school quiet hours (J009,
  // J010, feature 09). Ledger BM-242. Reason: no registered row names these acts.
  // Review: verifier report to be named at the join (this cloud build:
  // docs/evidence/cloud-reports/b1229-b3-enrol-setup-records-report.json)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'communication.audience.draft',
    requirement: 'BP-COMMS-AUDIENCE-DRAFT-001',
    binding: 'POST /api/v1/communication/audiences/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.audience.publish',
    requirement: 'BP-COMMS-AUDIENCE-PUBLISH-001',
    binding: 'POST /api/v1/communication/audiences/drafts/:id/publish',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.audience.drafts.list',
    requirement: 'BP-COMMS-AUDIENCE-DRAFT-LIST-001',
    binding: 'GET /api/v1/communication/audiences/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.audience.draft.members.list',
    requirement: 'BP-COMMS-AUDIENCE-MEMBER-LIST-001',
    binding: 'GET /api/v1/communication/audiences/drafts/:id/members',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.audience.versions.list',
    requirement: 'BP-COMMS-AUDIENCE-VERSION-LIST-001',
    binding: 'GET /api/v1/communication/audiences',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.audience.candidates.list',
    requirement: 'BP-COMMS-AUDIENCE-CANDIDATE-LIST-001',
    binding: 'GET /api/v1/communication/audiences/member-candidates',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.quiet_hours.draft',
    requirement: 'BP-COMMS-QUIET-HOURS-DRAFT-001',
    binding: 'POST /api/v1/communication/quiet-hours-policies/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.quiet_hours.sign',
    requirement: 'BP-COMMS-QUIET-HOURS-SIGN-001',
    binding: 'POST /api/v1/communication/quiet-hours-policies/drafts/:id/sign',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.quiet_hours.drafts.list',
    requirement: 'BP-COMMS-QUIET-HOURS-DRAFT-LIST-001',
    binding: 'GET /api/v1/communication/quiet-hours-policies/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.quiet_hours.versions.list',
    requirement: 'BP-COMMS-QUIET-HOURS-VERSION-LIST-001',
    binding: 'GET /api/v1/communication/quiet-hours-policies',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION, PROVISIONAL (feature 31 FR-021): the two enrolment
  // prerequisite reads. BP-ENROLMENT-CREATE-001 is on list A and would enable
  // them in every list-A selector with no one choosing them. Owner confirms
  // the id and the ledger row before main.
  {
    operation: 'enrolment.prerequisite.list',
    requirement: 'BP-ENROLMENT-PREREQUISITE-READ-001',
    binding: 'GET /api/v1/enrolment-prerequisites',
    ledger: 'BM-041',
  },
  {
    operation: 'enrolment.prerequisite-policy.published-kinds',
    requirement: 'BP-ENROLMENT-PREREQUISITE-READ-001',
    binding: 'GET /api/v1/enrolment-prerequisite-policies/published-kinds',
    ledger: 'BM-041',
  },
  // Feature 38 FR-015: the producer of handover authorities had no row. Ledger
  // BM-242; no verifier report yet (built-not-verified.tsv,
  // feature/build-campus-services-20261229); supervisor ruling 2026-12-23,
  // owner confirms before main.
  {
    operation: 'transport.handover_authority.issue',
    requirement: 'BP-TRANSPORT-HANDOVER-AUTHORITY-001',
    binding: 'POST /api/v1/transport/handover-authorities',
    ledger: 'BM-242',
  },
  {
    operation: 'transport.handover_authority.revoke',
    requirement: 'BP-TRANSPORT-HANDOVER-AUTHORITY-001',
    binding: 'POST /api/v1/transport/handover-authorities/:id/revocation',
    ledger: 'BM-242',
  },
  {
    operation: 'transport.handover_authority.list',
    requirement: 'BP-TRANSPORT-HANDOVER-AUTHORITY-001',
    binding: 'GET /api/v1/transport/handover-authorities',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the choice lists of the academic screens (feature 31
  // FR-005.b). Ledger BM-242. Reason: they are new reads with no row in the
  // product requirement register, and a list A id would grow a release list.
  // Review: docs/evidence/cloud-reports/b1229-pickers-cohort-assignment-report.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'academic.year.choices_read',
    requirement: 'BP-ACADEMIC-YEAR-CHOICES-001',
    binding: 'GET /api/v1/academic/calendar-years',
    ledger: 'BM-242',
  },
  {
    operation: 'academic.assignment.staff_choices_read',
    requirement: 'BP-ACADEMIC-STAFF-CHOICES-001',
    binding: 'GET /api/v1/academic/assignments/staff-choices',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION, PROVISIONAL (feature 31 FR-021): the two enrolment
  // prerequisite reads. BP-ENROLMENT-CREATE-001 is on list A and would enable
  // them in every list-A selector with no one choosing them. Owner confirms
  // the id and the ledger row before main.
  {
    operation: 'recruitment.staff.policy.list',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/policies',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.requisition.list',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/requisitions',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.application.inbox',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/requisitions/:id/applications',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.check.list',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/applications/:id/checks',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.appeal.list',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/decisions/:id/appeals',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.offer.list',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/offers',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: correct and reopen a submitted register (feature 31).
  // Reason: the two routes are not the operations row 27 admits
  // (BP-ATTENDANCE-CORRECT-001, list A), so citing it would let a release root
  // admit them. Each cites its own id and is on no release list.
  // Ledger BM-224. CTO ruling 2026-12-29, owner confirms before main
  {
    operation: 'attendance.register.mark.correct',
    requirement: 'attendance.register.mark.correct',
    binding: 'POST /api/v1/attendance/records/:id/corrections',
    ledger: 'BM-224',
  },
  {
    operation: 'attendance.register.reopen',
    requirement: 'attendance.register.reopen',
    binding: 'POST /api/v1/attendance/records/:id/reopen',
    ledger: 'BM-224',
  },
  // PENDING REGISTRATION, PROVISIONAL (J130, feature 33 FR-019): the officer
  // and round pickers of the appointment screen. BP-SECURITY-ROUND-001 covers
  // the acts, not this read. Ledger BM-242; verifier report to be named at the
  // join (this build: docs/evidence/cloud-reports/
  // b1229-security-ops-rest-report.json); supervisor ruling 2026-12-23, owner
  // confirms before main.
  {
    operation: 'security.round.assignment_option.read',
    requirement: 'BP-SECURITY-ROUND-OPTION-READ-001',
    binding: 'GET /api/v1/security-ops/round-appointment-options',
  },
  // PENDING REGISTRATION: the staff recruitment routes (feature 32), one
  // requirement. Ledger BM-242. Reason: the six recruitment register rows are
  // product rows on no release list; no registered id is borrowed and the
  // routes stay disabled.
  // Verifier report on the lane these routes come from:
  // docs/evidence/cloud-verify-b1229-q-hr-recruitment-4dca75-report.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'recruitment.staff.policy.draft',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/policies',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.policy.publish',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/policies/:id/publish',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.requisition.draft',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/requisitions',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.requisition.edit',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'PATCH /api/v1/recruitment/requisitions/:id',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.requisition.publish',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/requisitions/:id/publish',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.requisition.supersede',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/requisitions/:id/supersede',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.requisition.checklist',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/requisitions/:id/checklist',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.requisition.review_status',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/requisitions/:id/review-status',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.application.submit',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/requisitions/:id/applications',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.application.correct',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/applications/:id/corrections',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.application.withdraw',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/applications/:id/withdrawals',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.application.packet',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/applications/:id/packet',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.application.completeness',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/applications/:id/completeness',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.assessment.record',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/applications/:id/assessments',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.accommodation.record',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/applications/:id/accommodations',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.check.record',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/applications/:id/checks',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.check.dispute',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding:
      'POST /api/v1/recruitment/applications/:id/checks/:checkId/disputes',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.check.dispute_resolve',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding:
      'POST /api/v1/recruitment/applications/:id/checks/:checkId/dispute-resolutions',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.decision.record',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/applications/:id/decisions',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.appeal.record',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/decisions/:id/appeals',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.offer.issue',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/offers',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.offer.accept',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/offers/:id/accept',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.offer.reject',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/offers/:id/reject',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.offer.withdraw',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/offers/:id/withdraw',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.offer.intent_read',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/offers/intents/:intentId',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.offer.deliver',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/offers/:id/deliveries',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.conversion.complete',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/offers/:id/conversion',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.conversion.abandon',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/offers/:id/conversion/abandon',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.policy.list',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/policies',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.requisition.list',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/requisitions',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.application.inbox',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/requisitions/:id/applications',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.check.list',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/applications/:id/checks',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.appeal.list',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/decisions/:id/appeals',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.offer.list',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/offers',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: correct and reopen a submitted register (feature 31).
  // Reason: the two routes are not the operations row 27 admits
  // (BP-ATTENDANCE-CORRECT-001, list A), so citing it would let a release root
  // admit them. Each cites its own id and is on no release list.
  // Ledger BM-224. CTO ruling 2026-12-29, owner confirms before main
  {
    operation: 'attendance.register.mark.correct',
    requirement: 'attendance.register.mark.correct',
    binding: 'POST /api/v1/attendance/records/:id/corrections',
    ledger: 'BM-224',
  },
  {
    operation: 'attendance.register.reopen',
    requirement: 'attendance.register.reopen',
    binding: 'POST /api/v1/attendance/records/:id/reopen',
    ledger: 'BM-224',
  },
] as const;

const product = (path: string): string =>
  readFileSync(resolve(__dirname, '../../../docs/product', path), 'utf8');

/** `requirement_id` is the fourth column of the register. */
const registered = new Set(
  product('PRODUCT_REQUIREMENT_REGISTER.csv')
    .split('\n')
    .slice(1)
    .map((line) => line.split(',')[3]),
);

const profile = product('release-profiles/FIRST_SCHOOL_PORTAL_V1.md');
const listA = new Set(
  [
    ...profile
      .slice(profile.indexOf('\n### A. '), profile.indexOf('\n### B. '))
      .matchAll(/^\| \d+ \| `(BP-[A-Z0-9-]+)` \|/gm),
  ].map((match) => match[1]),
);

/** The release controls the code's own release lists name. */
const controls = [...releaseLists().requirementIds].filter((id) =>
  id.startsWith('BP-RELEASE-'),
);

const onListA = (id: string): boolean => registered.has(id) && listA.has(id);

/** Pending only as the listed operation citing the listed requirement. */
const pending = (entry: {
  catalogue_operation_id: string;
  requirement_id: string;
}): boolean =>
  PENDING_REGISTRATION.some(
    (row) =>
      row.operation === entry.catalogue_operation_id &&
      row.requirement === entry.requirement_id,
  );

const cites = (entry: {
  catalogue_operation_id: string;
  requirement_id: string;
}): string => `${entry.catalogue_operation_id} cites ${entry.requirement_id}`;

describe('INV-AUTHZ-566 release list and catalogue cite registered rows', () => {
  it('reads a register, a list A and the controls, none empty', () => {
    expect(registered.size).toBeGreaterThan(100);
    expect(listA.size).toBeGreaterThan(0);
    expect(controls).toEqual(['BP-RELEASE-TCB-001']);
    expect(controls.filter((id) => !registered.has(id))).toEqual([]);
  });

  it('the list rule: every LIST_A id is a register row on profile list A', () => {
    expect(LIST_A_OPERATION_IDS.filter((id) => !onListA(id))).toEqual([]);
  });

  it('the entries rule: every catalogue entry cites a register row', () => {
    expect(RELEASE_CATALOGUE_ENTRIES.length).toBeGreaterThan(0);
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter(
        (entry) => !registered.has(entry.requirement_id) && !pending(entry),
      ).map(cites),
    ).toEqual([]);
  });

  it('the entries rule: every entry a root can enable cites a list A row or a release control', () => {
    const reachable = reachableIds(RELEASE_CATALOGUE_ENTRIES, releaseLists());
    const enableable = RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
      reachable.has(entry.catalogue_operation_id),
    );
    expect(enableable.length).toBeGreaterThan(0);
    expect(
      enableable
        .filter(
          (entry) =>
            !onListA(entry.requirement_id) &&
            !controls.includes(entry.requirement_id) &&
            !pending(entry),
        )
        .map(cites),
    ).toEqual([]);
  });

  it('the pending list is printed, holds no registered row and matches the catalogue', () => {
    console.log(
      `PENDING_REGISTRATION (${PENDING_REGISTRATION.length}, empty before main):\n${PENDING_REGISTRATION.map(
        (row) => `${row.ledger} ${row.operation} ${row.requirement}`,
      ).join('\n')}`,
    );
    expect(
      PENDING_REGISTRATION.filter((row) => registered.has(row.requirement)),
    ).toEqual([]);
    expect(new Set(PENDING_REGISTRATION.map((row) => row.operation)).size).toBe(
      PENDING_REGISTRATION.length,
    );
    for (const row of PENDING_REGISTRATION)
      for (const entry of RELEASE_CATALOGUE_ENTRIES.filter(
        (each) => each.catalogue_operation_id === row.operation,
      ))
        expect([entry.requirement_id, entry.binding]).toEqual([
          row.requirement,
          row.binding,
        ]);
  });

  it.each(PENDING_REGISTRATION)(
    'a release-restricted runtime refuses $operation with nothing admitted',
    (row) => {
      // No boot rule serves the binding without a manifest.
      expect(
        decideCatalogueGate({
          binding: row.binding,
          index: buildGateIndex(RELEASE_CATALOGUE_ENTRIES),
          admitted: new Set(),
        }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
      const production = jest.replaceProperty(
        process.env,
        'NODE_ENV',
        'production',
      );
      try {
        const guard = new ReleaseAdmissionGuard(new Reflector());
        const context = new ExecutionContextHost(
          [],
          class PendingRoute {},
          () => undefined,
        );
        expect(() => guard.canActivate(context)).toThrow(
          ServiceUnavailableException,
        );
      } finally {
        production.restore();
      }
    },
  );

  it.each<IdentityRequirementId>([
    'BP-INVITATION-REISSUE-001',
    'BP-IDENTITY-RECOVERY-ASSIST-001',
  ])(
    'a release-restricted runtime keeps the identity gate of %s closed',
    (requirement) => {
      const restricted = { NODE_ENV: 'production' };
      const admission = resolveStagingReleaseAdmission(restricted);
      expect(() =>
        assertRequirementAdmitted(requirement, admission.admitted),
      ).toThrow('This operation is not available in this release.');
      expect(() =>
        resolveStagingReleaseAdmission({
          ...restricted,
          RELEASE_BOOT_POLICY_FILE: '/nonexistent',
        }),
      ).toThrow('Staging release authority refused in restricted runtime');
    },
  );
});
