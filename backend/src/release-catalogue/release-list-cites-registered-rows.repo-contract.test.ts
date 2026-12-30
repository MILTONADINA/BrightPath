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
  // PENDING REGISTRATION: the 76 wave f operations, 26 requirements, one per record,
  // each with one criterion BP-<same stem>-AC-001 (Ledger BM-236 and BM-242,
  // pending registration at the owner's profile sitting). Reason: no registered
  // id fits these records and a list A id would put them on a release list.
  // Review: cloud-verify-b1229-whole-wave-f-routes-a9e5a5-report.json
  // supervisor ruling 2026-12-23, owner confirms before main
  // feature 55 GR-05, provider callback account
  {
    operation: 'integration.provider_callback_account.list',
    requirement: 'BP-PROVIDER-CALLBACK-ACCOUNT-001',
    binding: 'GET /api/v1/provider-callback-accounts',
    ledger: 'BM-242',
  },
  {
    operation: 'integration.provider_callback_account.draft',
    requirement: 'BP-PROVIDER-CALLBACK-ACCOUNT-001',
    binding: 'POST /api/v1/provider-callback-accounts/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'integration.provider_callback_account.publish',
    requirement: 'BP-PROVIDER-CALLBACK-ACCOUNT-001',
    binding:
      'POST /api/v1/provider-callback-accounts/drafts/:draftId/publication',
    ledger: 'BM-242',
  },
  // feature 55 GR-08, operation catalogue entry
  {
    operation: 'release.operation_catalogue_entry.list',
    requirement: 'BP-OPERATION-CATALOGUE-PUBLISH-001',
    binding: 'GET /api/v1/operation-catalogue-entries',
    ledger: 'BM-242',
  },
  {
    operation: 'release.operation_catalogue_entry.draft',
    requirement: 'BP-OPERATION-CATALOGUE-PUBLISH-001',
    binding: 'POST /api/v1/operation-catalogue-entries/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'release.operation_catalogue_entry.publish',
    requirement: 'BP-OPERATION-CATALOGUE-PUBLISH-001',
    binding:
      'POST /api/v1/operation-catalogue-entries/drafts/:draftId/publication',
    ledger: 'BM-242',
  },
  // feature 55 GR-06, webhook retention period
  {
    operation: 'platform.webhook_retention_policy.list',
    requirement: 'BP-WEBHOOK-RETENTION-001',
    binding: 'GET /api/v1/webhook-retention-policies',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.webhook_retention_policy.draft',
    requirement: 'BP-WEBHOOK-RETENTION-001',
    binding: 'POST /api/v1/webhook-retention-policies/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.webhook_retention_policy.publish',
    requirement: 'BP-WEBHOOK-RETENTION-001',
    binding:
      'POST /api/v1/webhook-retention-policies/drafts/:draftId/publication',
    ledger: 'BM-242',
  },
  // feature 55 GR-06, job retention period
  {
    operation: 'platform.job_retention_policy.list',
    requirement: 'BP-JOB-RETENTION-001',
    binding: 'GET /api/v1/job-retention-policies',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.job_retention_policy.draft',
    requirement: 'BP-JOB-RETENTION-001',
    binding: 'POST /api/v1/job-retention-policies/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.job_retention_policy.publish',
    requirement: 'BP-JOB-RETENTION-001',
    binding: 'POST /api/v1/job-retention-policies/drafts/:draftId/publication',
    ledger: 'BM-242',
  },
  // feature 55 GR-07, evidence hold
  {
    operation: 'files.evidence_hold.list',
    requirement: 'BP-EVIDENCE-HOLD-001',
    binding: 'GET /api/v1/evidence-holds',
    ledger: 'BM-242',
  },
  {
    operation: 'files.evidence_hold.draft',
    requirement: 'BP-EVIDENCE-HOLD-001',
    binding: 'POST /api/v1/evidence-holds/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'files.evidence_hold.publish',
    requirement: 'BP-EVIDENCE-HOLD-001',
    binding: 'POST /api/v1/evidence-holds/drafts/:draftId/publication',
    ledger: 'BM-242',
  },
  // feature 55 GR-09, national exam result
  {
    operation: 'analytics.national_exam_result.list',
    requirement: 'BP-NATIONAL-EXAM-RESULT-001',
    binding: 'GET /api/v1/kcse-results',
    ledger: 'BM-242',
  },
  {
    operation: 'analytics.national_exam_result.draft',
    requirement: 'BP-NATIONAL-EXAM-RESULT-001',
    binding: 'POST /api/v1/kcse-results/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'analytics.national_exam_result.publish',
    requirement: 'BP-NATIONAL-EXAM-RESULT-001',
    binding: 'POST /api/v1/kcse-results/drafts/:draftId/publication',
    ledger: 'BM-242',
  },
  // feature 66 FR-009.b, access policy
  {
    operation: 'lms.access.policy.publish',
    requirement: 'BP-LMS-ACCESS-POLICY-001',
    binding: 'POST /api/v1/lms/access/policies',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.policy.read',
    requirement: 'BP-LMS-ACCESS-POLICY-001',
    binding: 'GET /api/v1/lms/access/policies/:family/current',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.policy.history.read',
    requirement: 'BP-LMS-ACCESS-POLICY-001',
    binding: 'GET /api/v1/lms/access/policies/:family/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.policy.version.read',
    requirement: 'BP-LMS-ACCESS-POLICY-001',
    binding: 'GET /api/v1/lms/access/policies/:family/versions/:version',
    ledger: 'BM-242',
  },
  // feature 66 FR-009.b, guardian access decision
  {
    operation: 'lms.access.guardian.decide',
    requirement: 'BP-LMS-GUARDIAN-ACCESS-001',
    binding: 'POST /api/v1/lms/access/guardian-decisions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.guardian.history.read',
    requirement: 'BP-LMS-GUARDIAN-ACCESS-001',
    binding: 'GET /api/v1/lms/access/guardian-decisions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.guardian.decision.read',
    requirement: 'BP-LMS-GUARDIAN-ACCESS-001',
    binding: 'GET /api/v1/lms/access/guardian-decisions/:id',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.guardian.read',
    requirement: 'BP-LMS-GUARDIAN-ACCESS-001',
    binding: 'GET /api/v1/lms/access/guardian-access',
    ledger: 'BM-242',
  },
  // feature 66 FR-009.b, accommodation decision
  {
    operation: 'lms.access.accommodation.decide',
    requirement: 'BP-LMS-ACCOMMODATION-001',
    binding: 'POST /api/v1/lms/access/accommodation-decisions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.accommodation.read',
    requirement: 'BP-LMS-ACCOMMODATION-001',
    binding:
      'GET /api/v1/lms/access/students/:studentId/accommodation-decisions/current',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.accommodation.history.read',
    requirement: 'BP-LMS-ACCOMMODATION-001',
    binding:
      'GET /api/v1/lms/access/students/:studentId/accommodation-decisions/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.access.accommodation.version.read',
    requirement: 'BP-LMS-ACCOMMODATION-001',
    binding:
      'GET /api/v1/lms/access/students/:studentId/accommodation-decisions/versions/:version',
    ledger: 'BM-242',
  },
  // feature 67 FR-014.a, completion evidence
  {
    operation: 'lms.completion.evidence.read',
    requirement: 'BP-LMS-COMPLETION-EVIDENCE-001',
    binding: 'GET /api/v1/lms/evidence/completion/current',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.completion.evidence.history.read',
    requirement: 'BP-LMS-COMPLETION-EVIDENCE-001',
    binding: 'GET /api/v1/lms/evidence/completion/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.completion.evidence.version.read',
    requirement: 'BP-LMS-COMPLETION-EVIDENCE-001',
    binding: 'GET /api/v1/lms/evidence/completion/versions/:version',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.completion.evidence.record',
    requirement: 'BP-LMS-COMPLETION-EVIDENCE-001',
    binding: 'POST /api/v1/lms/evidence/completion',
    ledger: 'BM-242',
  },
  // feature 67 FR-013, discussion policy
  {
    operation: 'lms.discussion.policy.read',
    requirement: 'BP-LMS-DISCUSSION-POLICY-001',
    binding: 'GET /api/v1/lms/evidence/discussion-policies/current',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.discussion.policy.history.read',
    requirement: 'BP-LMS-DISCUSSION-POLICY-001',
    binding: 'GET /api/v1/lms/evidence/discussion-policies/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.discussion.policy.version.read',
    requirement: 'BP-LMS-DISCUSSION-POLICY-001',
    binding: 'GET /api/v1/lms/evidence/discussion-policies/versions/:version',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.discussion.policy.publish',
    requirement: 'BP-LMS-DISCUSSION-POLICY-001',
    binding: 'POST /api/v1/lms/evidence/discussion-policies',
    ledger: 'BM-242',
  },
  // feature 66 FR-008, media representation
  {
    operation: 'lms.media.representation.read',
    requirement: 'BP-LMS-MEDIA-REPRESENTATION-001',
    binding: 'GET /api/v1/lms/evidence/media-representations/current',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.media.representation.history.read',
    requirement: 'BP-LMS-MEDIA-REPRESENTATION-001',
    binding: 'GET /api/v1/lms/evidence/media-representations/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.media.representation.version.read',
    requirement: 'BP-LMS-MEDIA-REPRESENTATION-001',
    binding: 'GET /api/v1/lms/evidence/media-representations/versions/:version',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.media.representation.record',
    requirement: 'BP-LMS-MEDIA-REPRESENTATION-001',
    binding: 'POST /api/v1/lms/evidence/media-representations',
    ledger: 'BM-242',
  },
  // feature 66 FR-007, LMS governance record
  {
    operation: 'lms.governance.record.read',
    requirement: 'BP-LMS-GOVERNANCE-RECORD-001',
    binding: 'GET /api/v1/lms/governance/:family/current',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.governance.record.history.read',
    requirement: 'BP-LMS-GOVERNANCE-RECORD-001',
    binding: 'GET /api/v1/lms/governance/:family/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.governance.record.version.read',
    requirement: 'BP-LMS-GOVERNANCE-RECORD-001',
    binding: 'GET /api/v1/lms/governance/:family/versions/:version',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.governance.record.publish',
    requirement: 'BP-LMS-GOVERNANCE-RECORD-001',
    binding: 'POST /api/v1/lms/governance/:family/versions',
    ledger: 'BM-242',
  },
  // features 67 FR-013.a/.b and 69 FR-002.a, shared governed read and publication
  {
    operation: 'lms.governed.record.read',
    requirement: 'BP-LMS-GOVERNED-PUBLICATION-001',
    binding: 'GET /api/v1/lms/governed/:family/chains/:chainId/current',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.governed.record.history.read',
    requirement: 'BP-LMS-GOVERNED-PUBLICATION-001',
    binding: 'GET /api/v1/lms/governed/:family/chains/:chainId/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.governed.record.version.read',
    requirement: 'BP-LMS-GOVERNED-PUBLICATION-001',
    binding:
      'GET /api/v1/lms/governed/:family/chains/:chainId/versions/:version',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.governed.record.draft.read',
    requirement: 'BP-LMS-GOVERNED-PUBLICATION-001',
    binding: 'GET /api/v1/lms/governed/:family/drafts/:draftId',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.governed.record.publish',
    requirement: 'BP-LMS-GOVERNED-PUBLICATION-001',
    binding: 'POST /api/v1/lms/governed/:family/drafts/:draftId/publication',
    ledger: 'BM-242',
  },
  // feature 67 FR-013.a, discussion hold draft
  {
    operation: 'lms.discussion.hold.draft',
    requirement: 'BP-LMS-DISCUSSION-HOLD-001',
    binding: 'POST /api/v1/lms/governed/discussion-holds/drafts',
    ledger: 'BM-242',
  },
  // feature 67 FR-013.b, retention plan draft
  {
    operation: 'lms.discussion.retention_plan.draft',
    requirement: 'BP-LMS-DISCUSSION-RETENTION-001',
    binding: 'POST /api/v1/lms/governed/discussion-retention/drafts',
    ledger: 'BM-242',
  },
  // feature 69 FR-002.a, offline quiz proof draft
  {
    operation: 'lms.offline.quiz.proof.draft',
    requirement: 'BP-LMS-OFFLINE-QUIZ-PROOF-001',
    binding: 'POST /api/v1/lms/governed/offline-quiz-proofs/drafts',
    ledger: 'BM-242',
  },
  // feature 85 SL-GRANT, capability grant
  {
    operation: 'tertiary.capability.list',
    requirement: 'BP-TERTIARY-CAPABILITY-GRANT-001',
    binding: 'GET /api/v1/tertiary/attendance/capability-grants',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.capability.grant',
    requirement: 'BP-TERTIARY-CAPABILITY-GRANT-001',
    binding: 'POST /api/v1/tertiary/attendance/capability-grants',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.capability.revoke',
    requirement: 'BP-TERTIARY-CAPABILITY-GRANT-001',
    binding:
      'POST /api/v1/tertiary/attendance/capability-grants/:grantId/revocation',
    ledger: 'BM-242',
  },
  // feature 85 SL-RULE, attendance policy rule
  {
    operation: 'tertiary.policy_rule.list',
    requirement: 'BP-TERTIARY-POLICY-RULE-001',
    binding: 'GET /api/v1/tertiary/attendance/policy-rules',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.policy_rule.draft',
    requirement: 'BP-TERTIARY-POLICY-RULE-001',
    binding: 'POST /api/v1/tertiary/attendance/policy-rules',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.policy_rule.publish',
    requirement: 'BP-TERTIARY-POLICY-RULE-001',
    binding:
      'POST /api/v1/tertiary/attendance/policy-rules/:ruleId/publication',
    ledger: 'BM-242',
  },
  // feature 85 SL-ENGAGE, engagement indicator
  {
    operation: 'tertiary.engagement.compute',
    requirement: 'BP-TERTIARY-ENGAGEMENT-COMPUTE-001',
    binding: 'POST /api/v1/tertiary/analytics/engagement/computations',
    ledger: 'BM-242',
  },
  // feature 85 FR-008, session batch
  {
    operation: 'tertiary.attendance.session.draft',
    requirement: 'BP-TERTIARY-SESSION-BATCH-001',
    binding: 'POST /api/v1/tertiary/attendance/session-batches',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.attendance.session.publish',
    requirement: 'BP-TERTIARY-SESSION-BATCH-001',
    binding: 'POST /api/v1/tertiary/attendance/session-batches/:id/publish',
    ledger: 'BM-242',
  },
  // feature 85 FR-005, published course session
  {
    operation: 'tertiary.attendance.session.list',
    requirement: 'BP-TERTIARY-SESSION-RECORD-001',
    binding: 'GET /api/v1/tertiary/attendance/sessions',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.attendance.session.correct',
    requirement: 'BP-TERTIARY-SESSION-RECORD-001',
    binding: 'POST /api/v1/tertiary/attendance/sessions/:id/corrections',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.attendance.roster.read',
    requirement: 'BP-TERTIARY-SESSION-RECORD-001',
    binding: 'GET /api/v1/tertiary/attendance/sessions/:id/roster',
    ledger: 'BM-242',
  },
  // feature 85 FR-006, attendance record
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
  // feature 85 FR-011, QR capture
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
  // feature 85 FR-012, NFC capture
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
  // feature 85 FR-009, biometric capture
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
