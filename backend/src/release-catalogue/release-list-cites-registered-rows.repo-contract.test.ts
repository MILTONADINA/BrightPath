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
  // PENDING REGISTRATION: the tenant owner's schools and staff transfer screen
  // (feature 36 FR-013 to FR-017a). Reason: each row cites its own operation
  // id; the register rows are the owner's act. Ledger BM-074 (the owner
  // routes, FR-075a). supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'organization.school.create',
    requirement: 'organization.school.create',
    binding: 'POST /api/v1/organization/schools',
    ledger: 'BM-074',
  },
  {
    operation: 'organization.school.rename',
    requirement: 'organization.school.rename',
    binding: 'POST /api/v1/organization/schools/:id/name-versions',
    ledger: 'BM-074',
  },
  {
    operation: 'organization.school.archive',
    requirement: 'organization.school.archive',
    binding: 'POST /api/v1/organization/schools/:id/archive',
    ledger: 'BM-074',
  },
  {
    operation: 'organization.school.move',
    requirement: 'organization.school.move',
    binding: 'POST /api/v1/organization/schools/:id/move',
    ledger: 'BM-074',
  },
  {
    operation: 'organization.school.topology_read',
    requirement: 'organization.school.topology_read',
    binding: 'GET /api/v1/organization/school-topology',
    ledger: 'BM-074',
  },
  {
    operation: 'organization.staff.transfer',
    requirement: 'organization.staff.transfer',
    binding: 'POST /api/v1/organization/staff-transfers',
    ledger: 'BM-074',
  },
  {
    operation: 'organization.staff.transfer_candidates_read',
    requirement: 'organization.staff.transfer_candidates_read',
    binding: 'GET /api/v1/organization/staff-transfers/candidates',
    ledger: 'BM-074',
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
    operation: 'school.record_choices.read',
    requirement: 'school.record_choices.read',
    binding: 'GET /api/v1/school-records/choices',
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
  // PENDING REGISTRATION (ledger BM-242, order O97): operator-roster operations
  // of feature 30 FR-091 and FR-093. Reason: no registered id names these acts
  // alone and a list-A id would widen a release list. Review: cloud report
  // docs/evidence/cloud-reports/b1229-b2-operator-and-release-authority-report.json;
  // verifier (FIX at 15a8b56ab5): docs/evidence/cloud-verify-b1229-q-operator-release-15a8b5-report.json
  // on branch feature/cloud-verify-b1229-q-operator-release-15a8b5. supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'saas.catalog.offer_list',
    requirement: 'BP-SAAS-OFFER-LIST-001',
    binding: 'GET /api/v1/platform/commercial-offers',
    ledger: 'BM-242',
  },
  {
    operation: 'saas.catalog.offer_draft',
    requirement: 'BP-SAAS-OFFER-DRAFT-001',
    binding: 'POST /api/v1/platform/commercial-offers',
    ledger: 'BM-242',
  },
  {
    operation: 'saas.catalog.offer_approve',
    requirement: 'BP-SAAS-OFFER-APPROVE-001',
    binding: 'POST /api/v1/platform/commercial-offers/:offerId/approve',
    ledger: 'BM-242',
  },
  {
    operation: 'profile.claims.check',
    requirement: 'BP-PROFILE-CLAIMS-CHECK-001',
    binding: 'POST /api/v1/profile/claims/check',
    ledger: 'BM-242',
  },
  {
    operation: 'profile.budget.record',
    requirement: 'BP-PROFILE-BUDGET-RECORD-001',
    binding: 'POST /api/v1/profile/budgets',
    ledger: 'BM-242',
  },
  {
    operation: 'profile.locale.admit',
    requirement: 'BP-PROFILE-LOCALE-ADMIT-001',
    binding: 'POST /api/v1/profile/locales/:locale/admission',
    ledger: 'BM-242',
  },
  {
    operation: 'ops.signal_inventory.approve',
    requirement: 'BP-OPS-INVENTORY-APPROVE-001',
    binding: 'POST /api/v1/ops/signal-inventories',
    ledger: 'BM-242',
  },
  {
    operation: 'ops.signal_inventory.draft',
    requirement: 'BP-OPS-INVENTORY-DRAFT-001',
    binding: 'POST /api/v1/ops/signal-inventory-drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'release.manifest.admit',
    requirement: 'BP-RELEASE-MANIFEST-ADMIT-001',
    binding: 'POST /api/v1/control/manifests',
    ledger: 'BM-242',
  },
  {
    operation: 'release.manifest.transition',
    requirement: 'BP-RELEASE-MANIFEST-TRANSITION-001',
    binding: 'POST /api/v1/control/manifests/:id/transitions',
    ledger: 'BM-242',
  },
  {
    operation: 'release.manifest.read',
    requirement: 'BP-RELEASE-MANIFEST-READ-001',
    binding: 'GET /api/v1/control/manifests',
    ledger: 'BM-242',
  },
  {
    operation: 'release.cohort.read',
    requirement: 'BP-RELEASE-COHORT-READ-001',
    binding: 'GET /api/v1/control/cohorts',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the wave-f operations (platform records, LMS
  // lifecycles, tertiary attendance), one new requirement and criterion id per
  // record family. Reason: no registered id covers them. Ledger BM-242.
  // Review: docs/evidence/cloud-verify-b1229-whole-fold-wave-f-fd5bb9-r2-report.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'integration.provider_callback_account.list',
    requirement: 'BP-PLATFORM-CALLBACK-RECORD-001',
    binding: 'GET /api/v1/provider-callback-accounts',
    ledger: 'BM-242',
  },
  {
    operation: 'integration.provider_callback_account.draft',
    requirement: 'BP-PLATFORM-CALLBACK-RECORD-001',
    binding: 'POST /api/v1/provider-callback-accounts/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'integration.provider_callback_account.publish',
    requirement: 'BP-PLATFORM-CALLBACK-RECORD-001',
    binding:
      'POST /api/v1/provider-callback-accounts/drafts/:draftId/publication',
    ledger: 'BM-242',
  },
  {
    operation: 'release.operation_catalogue_entry.list',
    requirement: 'BP-PLATFORM-CATALOGUE-RECORD-001',
    binding: 'GET /api/v1/operation-catalogue-entries',
    ledger: 'BM-242',
  },
  {
    operation: 'release.operation_catalogue_entry.draft',
    requirement: 'BP-PLATFORM-CATALOGUE-RECORD-001',
    binding: 'POST /api/v1/operation-catalogue-entries/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'release.operation_catalogue_entry.publish',
    requirement: 'BP-PLATFORM-CATALOGUE-RECORD-001',
    binding:
      'POST /api/v1/operation-catalogue-entries/drafts/:draftId/publication',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.webhook_retention_policy.list',
    requirement: 'BP-PLATFORM-RETENTION-RECORD-001',
    binding: 'GET /api/v1/webhook-retention-policies',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.webhook_retention_policy.draft',
    requirement: 'BP-PLATFORM-RETENTION-RECORD-001',
    binding: 'POST /api/v1/webhook-retention-policies/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.webhook_retention_policy.publish',
    requirement: 'BP-PLATFORM-RETENTION-RECORD-001',
    binding:
      'POST /api/v1/webhook-retention-policies/drafts/:draftId/publication',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.job_retention_policy.list',
    requirement: 'BP-PLATFORM-RETENTION-RECORD-001',
    binding: 'GET /api/v1/job-retention-policies',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.job_retention_policy.draft',
    requirement: 'BP-PLATFORM-RETENTION-RECORD-001',
    binding: 'POST /api/v1/job-retention-policies/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.job_retention_policy.publish',
    requirement: 'BP-PLATFORM-RETENTION-RECORD-001',
    binding: 'POST /api/v1/job-retention-policies/drafts/:draftId/publication',
    ledger: 'BM-242',
  },
  {
    operation: 'files.evidence_hold.list',
    requirement: 'BP-FILES-HOLD-RECORD-001',
    binding: 'GET /api/v1/evidence-holds',
    ledger: 'BM-242',
  },
  {
    operation: 'files.evidence_hold.draft',
    requirement: 'BP-FILES-HOLD-RECORD-001',
    binding: 'POST /api/v1/evidence-holds/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'files.evidence_hold.publish',
    requirement: 'BP-FILES-HOLD-RECORD-001',
    binding: 'POST /api/v1/evidence-holds/drafts/:draftId/publication',
    ledger: 'BM-242',
  },
  {
    operation: 'analytics.national_exam_result.list',
    requirement: 'BP-ANALYTICS-RESULT-RECORD-001',
    binding: 'GET /api/v1/kcse-results',
    ledger: 'BM-242',
  },
  {
    operation: 'analytics.national_exam_result.draft',
    requirement: 'BP-ANALYTICS-RESULT-RECORD-001',
    binding: 'POST /api/v1/kcse-results/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'analytics.national_exam_result.publish',
    requirement: 'BP-ANALYTICS-RESULT-RECORD-001',
    binding: 'POST /api/v1/kcse-results/drafts/:draftId/publication',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.policy.publish',
    requirement: 'BP-LMS-ACCESS-DECIDE-001',
    binding: 'POST /api/v1/lms/access/policies',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.policy.read',
    requirement: 'BP-LMS-ACCESS-DECIDE-001',
    binding: 'GET /api/v1/lms/access/policies/:family/current',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.policy.history.read',
    requirement: 'BP-LMS-ACCESS-DECIDE-001',
    binding: 'GET /api/v1/lms/access/policies/:family/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.policy.version.read',
    requirement: 'BP-LMS-ACCESS-DECIDE-001',
    binding: 'GET /api/v1/lms/access/policies/:family/versions/:version',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.guardian.decide',
    requirement: 'BP-LMS-ACCESS-DECIDE-001',
    binding: 'POST /api/v1/lms/access/guardian-decisions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.guardian.history.read',
    requirement: 'BP-LMS-ACCESS-DECIDE-001',
    binding: 'GET /api/v1/lms/access/guardian-decisions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.guardian.decision.read',
    requirement: 'BP-LMS-ACCESS-DECIDE-001',
    binding: 'GET /api/v1/lms/access/guardian-decisions/:id',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.guardian.read',
    requirement: 'BP-LMS-ACCESS-DECIDE-001',
    binding: 'GET /api/v1/lms/access/guardian-access',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.accommodation.decide',
    requirement: 'BP-LMS-ACCESS-DECIDE-001',
    binding: 'POST /api/v1/lms/access/accommodation-decisions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.accommodation.read',
    requirement: 'BP-LMS-ACCESS-DECIDE-001',
    binding:
      'GET /api/v1/lms/access/students/:studentId/accommodation-decisions/current',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.accommodation.history.read',
    requirement: 'BP-LMS-ACCESS-DECIDE-001',
    binding:
      'GET /api/v1/lms/access/students/:studentId/accommodation-decisions/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.accommodation.version.read',
    requirement: 'BP-LMS-ACCESS-DECIDE-001',
    binding:
      'GET /api/v1/lms/access/students/:studentId/accommodation-decisions/versions/:version',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.completion.evidence.read',
    requirement: 'BP-LMS-COMPLETION-RECORD-001',
    binding: 'GET /api/v1/lms/evidence/completion/current',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.completion.evidence.history.read',
    requirement: 'BP-LMS-COMPLETION-RECORD-001',
    binding: 'GET /api/v1/lms/evidence/completion/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.completion.evidence.version.read',
    requirement: 'BP-LMS-COMPLETION-RECORD-001',
    binding: 'GET /api/v1/lms/evidence/completion/versions/:version',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.completion.evidence.record',
    requirement: 'BP-LMS-COMPLETION-RECORD-001',
    binding: 'POST /api/v1/lms/evidence/completion',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.discussion.policy.read',
    requirement: 'BP-LMS-DISCUSSION-RECORD-001',
    binding: 'GET /api/v1/lms/evidence/discussion-policies/current',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.discussion.policy.history.read',
    requirement: 'BP-LMS-DISCUSSION-RECORD-001',
    binding: 'GET /api/v1/lms/evidence/discussion-policies/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.discussion.policy.version.read',
    requirement: 'BP-LMS-DISCUSSION-RECORD-001',
    binding: 'GET /api/v1/lms/evidence/discussion-policies/versions/:version',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.discussion.policy.publish',
    requirement: 'BP-LMS-DISCUSSION-RECORD-001',
    binding: 'POST /api/v1/lms/evidence/discussion-policies',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.media.representation.read',
    requirement: 'BP-LMS-MEDIA-RECORD-001',
    binding: 'GET /api/v1/lms/evidence/media-representations/current',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.media.representation.history.read',
    requirement: 'BP-LMS-MEDIA-RECORD-001',
    binding: 'GET /api/v1/lms/evidence/media-representations/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.media.representation.version.read',
    requirement: 'BP-LMS-MEDIA-RECORD-001',
    binding: 'GET /api/v1/lms/evidence/media-representations/versions/:version',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.media.representation.record',
    requirement: 'BP-LMS-MEDIA-RECORD-001',
    binding: 'POST /api/v1/lms/evidence/media-representations',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.governance.record.read',
    requirement: 'BP-LMS-GOVERNANCE-PUBLISH-001',
    binding: 'GET /api/v1/lms/governance/:family/current',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.governance.record.history.read',
    requirement: 'BP-LMS-GOVERNANCE-PUBLISH-001',
    binding: 'GET /api/v1/lms/governance/:family/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.governance.record.version.read',
    requirement: 'BP-LMS-GOVERNANCE-PUBLISH-001',
    binding: 'GET /api/v1/lms/governance/:family/versions/:version',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.governance.record.publish',
    requirement: 'BP-LMS-GOVERNANCE-PUBLISH-001',
    binding: 'POST /api/v1/lms/governance/:family/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.governed.record.read',
    requirement: 'BP-LMS-HOLD-PUBLISH-001',
    binding: 'GET /api/v1/lms/governed/:family/chains/:chainId/current',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.governed.record.history.read',
    requirement: 'BP-LMS-HOLD-PUBLISH-001',
    binding: 'GET /api/v1/lms/governed/:family/chains/:chainId/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.governed.record.version.read',
    requirement: 'BP-LMS-HOLD-PUBLISH-001',
    binding:
      'GET /api/v1/lms/governed/:family/chains/:chainId/versions/:version',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.governed.record.draft.read',
    requirement: 'BP-LMS-HOLD-PUBLISH-001',
    binding: 'GET /api/v1/lms/governed/:family/drafts/:draftId',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.governed.record.publish',
    requirement: 'BP-LMS-HOLD-PUBLISH-001',
    binding: 'POST /api/v1/lms/governed/:family/drafts/:draftId/publication',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.discussion.hold.draft',
    requirement: 'BP-LMS-HOLD-PUBLISH-001',
    binding: 'POST /api/v1/lms/governed/discussion-holds/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.discussion.retention_plan.draft',
    requirement: 'BP-LMS-RETENTION-PUBLISH-001',
    binding: 'POST /api/v1/lms/governed/discussion-retention/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.offline.quiz.proof.draft',
    requirement: 'BP-LMS-QUIZ-PROOF-001',
    binding: 'POST /api/v1/lms/governed/offline-quiz-proofs/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.capability.list',
    requirement: 'BP-TERTIARY-GRANT-ISSUE-001',
    binding: 'GET /api/v1/tertiary/attendance/capability-grants',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.capability.grant',
    requirement: 'BP-TERTIARY-GRANT-ISSUE-001',
    binding: 'POST /api/v1/tertiary/attendance/capability-grants',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.capability.revoke',
    requirement: 'BP-TERTIARY-GRANT-ISSUE-001',
    binding:
      'POST /api/v1/tertiary/attendance/capability-grants/:grantId/revocation',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.policy_rule.list',
    requirement: 'BP-TERTIARY-RULE-PUBLISH-001',
    binding: 'GET /api/v1/tertiary/attendance/policy-rules',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.policy_rule.draft',
    requirement: 'BP-TERTIARY-RULE-PUBLISH-001',
    binding: 'POST /api/v1/tertiary/attendance/policy-rules',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.policy_rule.publish',
    requirement: 'BP-TERTIARY-RULE-PUBLISH-001',
    binding:
      'POST /api/v1/tertiary/attendance/policy-rules/:ruleId/publication',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.engagement.compute',
    requirement: 'BP-TERTIARY-ENGAGEMENT-COMPUTE-001',
    binding: 'POST /api/v1/tertiary/analytics/engagement/computations',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.attendance.session.draft',
    requirement: 'BP-TERTIARY-SESSION-PUBLISH-001',
    binding: 'POST /api/v1/tertiary/attendance/session-batches',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.attendance.session.publish',
    requirement: 'BP-TERTIARY-SESSION-PUBLISH-001',
    binding: 'POST /api/v1/tertiary/attendance/session-batches/:id/publish',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.attendance.session.list',
    requirement: 'BP-TERTIARY-SESSION-READ-001',
    binding: 'GET /api/v1/tertiary/attendance/sessions',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.attendance.session.correct',
    requirement: 'BP-TERTIARY-SESSION-READ-001',
    binding: 'POST /api/v1/tertiary/attendance/sessions/:id/corrections',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.attendance.roster.read',
    requirement: 'BP-TERTIARY-SESSION-READ-001',
    binding: 'GET /api/v1/tertiary/attendance/sessions/:id/roster',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.attendance.signal.submit',
    requirement: 'BP-TERTIARY-ATTENDANCE-RECORD-001',
    binding: 'POST /api/v1/tertiary/attendance/sessions/:id/signals',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.attendance.record.commit',
    requirement: 'BP-TERTIARY-ATTENDANCE-RECORD-001',
    binding: 'POST /api/v1/tertiary/attendance/sessions/:id/records',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.attendance.record.correct',
    requirement: 'BP-TERTIARY-ATTENDANCE-RECORD-001',
    binding: 'POST /api/v1/tertiary/attendance/records/:id/corrections',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.attendance.remark.write',
    requirement: 'BP-TERTIARY-ATTENDANCE-RECORD-001',
    binding: 'PUT /api/v1/tertiary/attendance/records/:id/remark',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.attendance.qr.issue',
    requirement: 'BP-TERTIARY-QR-CAPTURE-001',
    binding: 'POST /api/v1/tertiary/attendance/sessions/:id/qr-challenges',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.attendance.qr.respond',
    requirement: 'BP-TERTIARY-QR-CAPTURE-001',
    binding: 'POST /api/v1/tertiary/attendance/sessions/:id/qr-responses',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.attendance.nfc.batch',
    requirement: 'BP-TERTIARY-NFC-CAPTURE-001',
    binding: 'POST /api/v1/tertiary/attendance/nfc/batches',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.attendance.nfc.card.revoke',
    requirement: 'BP-TERTIARY-NFC-CAPTURE-001',
    binding: 'POST /api/v1/tertiary/attendance/nfc/cards/:id/revocations',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.attendance.biometric.enrol',
    requirement: 'BP-TERTIARY-BIOMETRIC-CAPTURE-001',
    binding: 'POST /api/v1/tertiary/attendance/biometrics/enrolments',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.attendance.biometric.match',
    requirement: 'BP-TERTIARY-BIOMETRIC-CAPTURE-001',
    binding: 'POST /api/v1/tertiary/attendance/biometrics/matches',
    ledger: 'BM-242',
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
  // PENDING REGISTRATION: the six platform pricing routes (feature 36 FR-031,
  // FR-032, FR-034). Ledger BM-242 (mounted under BM-244). Reason: the only
  // registered ids are BP-SAAS-CATALOG-001 and BP-SAAS-ACTIVATE-001, which a
  // provisional row never borrows; each route has its own id and stays
  // disabled. Review: the verifier's report file, not yet written.
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'platform.pricing.version.list',
    requirement: 'BP-PRICING-LIST-001',
    binding: 'GET /api/v1/platform/pricing/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.pricing.version.in_force_read',
    requirement: 'BP-PRICING-READ-001',
    binding: 'GET /api/v1/platform/pricing/versions/in-force',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.pricing.version.draft',
    requirement: 'BP-PRICING-DRAFT-001',
    binding: 'POST /api/v1/platform/pricing/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.pricing.version.approve',
    requirement: 'BP-PRICING-APPROVE-001',
    binding: 'POST /api/v1/platform/pricing/versions/:draftId/approve',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.pricing.school_offer.draft',
    requirement: 'BP-SCHOOL-OFFER-DRAFT-001',
    binding: 'POST /api/v1/platform/pricing/schools/:schoolId/offers',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.pricing.school_offer.approve',
    requirement: 'BP-SCHOOL-OFFER-APPROVE-001',
    binding: 'POST /api/v1/platform/pricing/school-offers/:offerId/approve',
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
  {
    operation: 'classes.class.create',
    requirement: 'BP-SCHOOL-CLASS-CREATE-001',
    binding: 'POST /api/v1/classes',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: a screen's supporting read (ledger BM-296). Reason:
  // no id of its own is registered, and citing the duty's list-A row would put
  // the read in a release root that only the owner's signed profile may widen.
  {
    operation: 'assessments.assessment.list',
    requirement: 'BP-ASSESSMENT-LIST-READ-001',
    binding: 'GET /api/v1/assessments',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: a screen's supporting read (ledger BM-296). Reason:
  // no id of its own is registered, and citing the duty's list-A row would put
  // the read in a release root that only the owner's signed profile may widen.
  {
    operation: 'attendance.class.markable_list',
    requirement: 'BP-ATTENDANCE-MARKABLE-CLASS-LIST-001',
    binding: 'GET /api/v1/attendance/markable-classes',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: a screen's supporting read (ledger BM-296). Reason:
  // no id of its own is registered, and citing the duty's list-A row would put
  // the read in a release root that only the owner's signed profile may widen.
  {
    operation: 'publication.grade.review_queue.read',
    requirement: 'BP-GRADE-REVIEW-QUEUE-READ-001',
    binding: 'GET /api/v1/academic-publication/grades/review-queue',
    ledger: 'BM-296',
  },
  // Supervisor ruling 2026-12-23, owner confirms before main. Not yet
  // verified: no verifier report exists. Reason: no registered id fits the read.
  {
    operation: 'conduct.purpose_grant.list',
    requirement: 'BP-CONDUCT-PURPOSE-GRANT-READ-001',
    binding:
      'GET /api/v1/disciplinary/conduct/schools/:organizationId/purpose-grants',
    ledger: 'BM-242',
  },
  // Supervisor ruling 2026-12-23, owner confirms before main. Not yet
  // verified: no verifier report exists. Reason: no registered id fits the read.
  {
    operation: 'conduct.authority_candidate.list',
    requirement: 'BP-CONDUCT-AUTHORITY-CANDIDATE-READ-001',
    binding:
      'GET /api/v1/disciplinary/conduct/schools/:organizationId/authority-candidates',
    ledger: 'BM-242',
  },
  // Supervisor ruling 2026-12-23, owner confirms before main. Not yet
  // verified: no verifier report exists. Reason: no registered id fits the step.
  {
    operation: 'conduct.purpose_grant.issue',
    requirement: 'BP-CONDUCT-PURPOSE-GRANT-ISSUE-001',
    binding: 'POST /api/v1/disciplinary/conduct/purpose-grants',
    ledger: 'BM-242',
  },
  // Supervisor ruling 2026-12-23, owner confirms before main. Not yet
  // verified: no verifier report exists. Reason: no registered id fits the step.
  {
    operation: 'conduct.purpose_grant.renew',
    requirement: 'BP-CONDUCT-PURPOSE-GRANT-RENEW-001',
    binding: 'POST /api/v1/disciplinary/conduct/purpose-grants/:id/renewals',
    ledger: 'BM-242',
  },
  // Supervisor ruling 2026-12-23, owner confirms before main. Not yet
  // verified: no verifier report exists. Reason: no registered id fits the step.
  {
    operation: 'conduct.purpose_grant.withdraw',
    requirement: 'BP-CONDUCT-PURPOSE-GRANT-WITHDRAW-001',
    binding: 'POST /api/v1/disciplinary/conduct/purpose-grants/:id/withdrawals',
    ledger: 'BM-242',
  },
  // Supervisor ruling 2026-12-23, owner confirms before main. Not yet
  // verified: no verifier report exists. Reason: no registered id fits the step.
  {
    operation: 'conduct.safety_assignment.appoint',
    requirement: 'BP-CONDUCT-SAFETY-ASSIGNMENT-APPOINT-001',
    binding: 'POST /api/v1/disciplinary/conduct/safety-assignments',
    ledger: 'BM-242',
  },
  // Supervisor ruling 2026-12-23, owner confirms before main. Not yet
  // verified: no verifier report exists. Reason: no registered id fits the step.
  {
    operation: 'conduct.safety_assignment.revoke',
    requirement: 'BP-CONDUCT-SAFETY-ASSIGNMENT-REVOKE-001',
    binding:
      'POST /api/v1/disciplinary/conduct/safety-assignments/:id/revocations',
    ledger: 'BM-242',
  },
  // Supervisor ruling 2026-12-23, owner confirms before main. Not yet
  // verified: no verifier report exists. Reason: no registered id fits the step.
  {
    operation: 'conduct.safety_assignment.reinstate',
    requirement: 'BP-CONDUCT-SAFETY-ASSIGNMENT-REINSTATE-001',
    binding:
      'POST /api/v1/disciplinary/conduct/safety-assignments/:id/reinstatements',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the conduct policy publish route (feature 60 FR-027,
  // J141 J142). No registered id fits it and a list-A id would grow a release
  // list. Ledger BM-242. Review: the verifier's report file, not yet written.
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'conduct.policy.publish',
    requirement: 'BP-CONDUCT-POLICY-PUBLISH-001',
    binding: 'POST /api/v1/disciplinary/conduct-policy-versions',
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
