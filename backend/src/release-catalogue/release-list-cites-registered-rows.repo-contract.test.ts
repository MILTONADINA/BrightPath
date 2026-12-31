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
  // PENDING REGISTRATION: the other routes of the research supervision and
  // examination screens (feature 77). Reason: no registered requirement names
  // these acts and none is borrowed; every route stays disabled. Ledger BM-306;
  // supervisor ruling 2026-12-23, owner confirms before main. No verifier
  // report yet.
  {
    operation: 'university.research_proposal_version.read',
    requirement: 'university.research_proposal_version.read',
    binding: 'GET /api/v1/university/research/:id/proposal-versions/:version',
    ledger: 'BM-306',
  },
  {
    operation: 'university.research_review.record',
    requirement: 'university.research_review.record',
    binding: 'POST /api/v1/university/research/:id/reviews',
    ledger: 'BM-306',
  },
  {
    operation: 'university.research_review_feedback.read',
    requirement: 'university.research_review_feedback.read',
    binding: 'GET /api/v1/university/research/:id/reviews/:reviewId/feedback',
    ledger: 'BM-306',
  },
  {
    operation: 'university.research_progress.record',
    requirement: 'university.research_progress.record',
    binding: 'POST /api/v1/university/research/:id/progress',
    ledger: 'BM-306',
  },
  {
    operation: 'university.research_project_decision.issue',
    requirement: 'university.research_project_decision.issue',
    binding: 'POST /api/v1/university/research/:id/decisions',
    ledger: 'BM-306',
  },
  {
    operation: 'university.research_deadline_state.read',
    requirement: 'university.research_deadline_state.read',
    binding: 'GET /api/v1/university/research/:id/deadline-state',
    ledger: 'BM-306',
  },
  // PENDING REGISTRATION: the research capability routes (feature 30 FR-098).
  // Reason: no registered requirement names these acts and none is borrowed;
  // every route stays disabled. Ledger BM-306; supervisor ruling 2026-12-23,
  // owner confirms before main. No verifier report yet.
  {
    operation: 'university.research_ethics_approval.record',
    requirement: 'university.research_ethics_approval.record',
    binding: 'POST /api/v1/university/research/:id/ethics-approvals',
    ledger: 'BM-306',
  },
  {
    operation: 'university.research_ethics_approval.revoke',
    requirement: 'university.research_ethics_approval.revoke',
    binding:
      'POST /api/v1/university/research/:id/ethics-approvals/:approvalId/revoke',
    ledger: 'BM-306',
  },
  {
    operation: 'university.research_supervisor_assignment.record',
    requirement: 'university.research_supervisor_assignment.record',
    binding: 'POST /api/v1/university/research/:id/supervisors',
    ledger: 'BM-306',
  },
  {
    operation: 'university.research_supervision_capacity.read',
    requirement: 'university.research_supervision_capacity.read',
    binding: 'GET /api/v1/university/research/:id/supervision-capacity',
    ledger: 'BM-306',
  },
  {
    operation: 'university.research_result.issue',
    requirement: 'university.research_result.issue',
    binding: 'POST /api/v1/university/research/:id/results',
    ledger: 'BM-306',
  },
  {
    operation: 'university.research_examiner_appointment.record',
    requirement: 'university.research_examiner_appointment.record',
    binding: 'POST /api/v1/university/research/:id/examiners',
    ledger: 'BM-306',
  },
  {
    operation: 'university.research_review_receipt.record',
    requirement: 'university.research_review_receipt.record',
    binding: 'POST /api/v1/university/research/:id/examiners/:aid/receipts',
    ledger: 'BM-306',
  },
  {
    operation: 'university.research_review_state.read',
    requirement: 'university.research_review_state.read',
    binding: 'GET /api/v1/university/research/:id/examiners/:aid/review-state',
    ledger: 'BM-306',
  },
  {
    operation: 'university.research_defence.record',
    requirement: 'university.research_defence.record',
    binding: 'POST /api/v1/university/research/:id/defences',
    ledger: 'BM-306',
  },
  {
    operation: 'university.research_data_grant.issue',
    requirement: 'university.research_data_grant.issue',
    binding: 'POST /api/v1/university/research/:id/grants',
    ledger: 'BM-306',
  },
  {
    operation: 'university.research_data_grant.revoke',
    requirement: 'university.research_data_grant.revoke',
    binding: 'POST /api/v1/university/research/:id/grants/:grantId/revoke',
    ledger: 'BM-306',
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
  // PENDING REGISTRATION: the two enrolment reads (feature 31 FR-041/FR-042).
  // Reason: no register row names either read, and BP-ENROLMENT-CREATE-001 is on
  // list A, so citing it would let a release root admit them under the create
  // rule. Each row cites its own operation id and is on no release list.
  // Ledger BM-224. Cloud verdict on 639d3e1383 (FIX, one HIGH).
  // CTO ruling 2026-12-29, owner confirms before main
  {
    operation: 'enrolment.prerequisite-policy.read',
    requirement: 'enrolment.prerequisite-policy.read',
    binding: 'GET /api/v1/enrolment-prerequisite-policies/published',
    ledger: 'BM-224',
  },
  {
    operation: 'enrolment.membership.list',
    requirement: 'enrolment.membership.list',
    binding: 'GET /api/v1/enrolment-memberships',
    ledger: 'BM-224',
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
  // PENDING REGISTRATION: research policy lifecycles and governance decisions
  // (feature 77 FR-029..FR-031). Ledger BM-242. Reason: no registered id covers
  // these writers and reads; the routes stay disabled.
  // Review: b1229-b3-a1-research-exam-policies-report.json and, for the two
  // decision lists, b1229-research-exam-finish-report.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'university.research_policy.draft',
    requirement: 'BP-RESEARCH-POLICY-DRAFT-001',
    binding:
      'POST /api/v1/university/governance/research-policies/:family/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_policy.publish',
    requirement: 'BP-RESEARCH-POLICY-PUBLISH-001',
    binding:
      'POST /api/v1/university/governance/research-policies/:family/publications',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_policy.withdraw',
    requirement: 'BP-RESEARCH-POLICY-WITHDRAW-001',
    binding:
      'POST /api/v1/university/governance/research-policies/:family/withdrawals',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_policy.read',
    requirement: 'BP-RESEARCH-POLICY-PROGRAMME-READ-001',
    binding: 'GET /api/v1/university/governance/research-policies/programmes',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_policy.list_drafts',
    requirement: 'BP-RESEARCH-POLICY-DRAFT-READ-001',
    binding:
      'GET /api/v1/university/governance/research-policies/:family/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_policy.current',
    requirement: 'BP-RESEARCH-POLICY-CURRENT-READ-001',
    binding:
      'GET /api/v1/university/governance/research-policies/:family/current',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_policy.version',
    requirement: 'BP-RESEARCH-POLICY-VERSION-READ-001',
    binding:
      'GET /api/v1/university/governance/research-policies/:family/versions/:id',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_decision.record',
    requirement: 'BP-RESEARCH-PANEL-APPOINT-001',
    binding:
      'POST /api/v1/university/governance/research-decisions/appointments',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_decision.end',
    requirement: 'BP-RESEARCH-PANEL-END-001',
    binding: 'POST /api/v1/university/governance/research-decisions/endings',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_decision.issue',
    requirement: 'BP-RESEARCH-CAPABILITY-ISSUE-001',
    binding:
      'POST /api/v1/university/governance/research-decisions/capability-issues',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_decision.revoke',
    requirement: 'BP-RESEARCH-CAPABILITY-REVOKE-001',
    binding:
      'POST /api/v1/university/governance/research-decisions/capability-revocations',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_decision.read',
    requirement: 'BP-RESEARCH-DECISION-CURRENT-READ-001',
    binding: 'GET /api/v1/university/governance/research-decisions/current',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_decision.version',
    requirement: 'BP-RESEARCH-DECISION-VERSION-READ-001',
    binding:
      'GET /api/v1/university/governance/research-decisions/versions/:id',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_decision.list',
    requirement: 'BP-RESEARCH-DECISION-LIST-001',
    binding: 'GET /api/v1/university/governance/research-decisions',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_decision.list_choices',
    requirement: 'BP-RESEARCH-DECISION-CHOICE-LIST-001',
    binding: 'GET /api/v1/university/governance/research-decisions/choices',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: supervisor qualification and conflict records
  // (feature 77 FR-033, FR-034). Ledger BM-242. Reason: no registered id covers
  // the writer of these two stores; the routes stay disabled.
  // Review: cloud-verify-b1229-q-research-grants-163dc9-report.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'university.research_qualifications.record',
    requirement: 'BP-RESEARCH-QUALIFICATION-RECORD-001',
    binding: 'POST /api/v1/university/research/staff/:staffId/qualifications',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_qualifications.end',
    requirement: 'BP-RESEARCH-QUALIFICATION-END-001',
    binding:
      'POST /api/v1/university/research/staff/:staffId/qualifications/:qualificationId/end',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_qualifications.list',
    requirement: 'BP-RESEARCH-QUALIFICATION-READ-001',
    binding: 'GET /api/v1/university/research/staff/:staffId/qualifications',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_conflicts.record',
    requirement: 'BP-RESEARCH-CONFLICT-RECORD-001',
    binding: 'POST /api/v1/university/research/staff/:staffId/conflicts',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_conflicts.list',
    requirement: 'BP-RESEARCH-CONFLICT-READ-001',
    binding: 'GET /api/v1/university/research/staff/:staffId/conflicts',
    ledger: 'BM-242',
  },
  // Supervisor ruling 2026-12-23, owner confirms before main. Built
  // 2026-12-29, not yet verified: no verifier report exists.
  {
    operation: 'conduct.safety_assignment.list',
    requirement: 'BP-CONDUCT-SAFETY-ASSIGNMENT-READ-001',
    binding:
      'GET /api/v1/disciplinary/conduct/schools/:organizationId/safety-assignments',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the school set-up doors (feature 30 FR-096, FR-097).
  // Ledger BM-242. Reason: no registered id fits, and a list-A id would grow a
  // release list; the routes stay disabled.
  // Review: docs/evidence/cloud-reports/b1229-build-school-setup-doors-2-report.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'academic.institution_level.set',
    requirement: 'BP-SCHOOL-LEVEL-SET-001',
    binding: 'PUT /api/v1/organization/institution-level',
    ledger: 'BM-242',
  },
  {
    operation: 'academic.grade_level.create',
    requirement: 'BP-SCHOOL-GRADE-CREATE-001',
    binding: 'POST /api/v1/classes/grade-levels',
    ledger: 'BM-242',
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
