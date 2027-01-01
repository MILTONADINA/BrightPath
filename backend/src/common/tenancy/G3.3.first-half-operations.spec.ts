/**
 * PREFLIGHT G3.3, INV-TENANCY-099: one authority scenario row per release
 * catalogue entry (docs/architecture/PREFLIGHT_CHECKLIST.md row G3.3). The
 * file name is historical: gate [84] names it by path. It covers the WHOLE
 * catalogue; nothing here depends on an entry's position or on how many there
 * are.
 *
 * HOW TO ADD A ROW (a wave adds rows for the entries it adds, and nothing else)
 *  1. Add the catalogue_operation_id to the ROWS list of the kind that DECIDES
 *     its authority (the route guard, or the check inside the handler). The
 *     row's prover refuses a route that does not declare that guard or is no
 *     longer served by that handler.
 *  2. If the route declares RecentReauthGuard, add the id to STEP_UP; if it
 *     declares @RequireMfaProof, add it to MFA_PROOF. Both lists are compared
 *     with the compiled routes, so a removed decorator fails by name.
 *  3. No kind fits (for example a resource route decided by a school-named
 *     approver grant): write a prover `(route) => { actual, expected }` in a
 *     G3.3.*-rows.spec-helper.ts and add its kind to ROWS and PROVERS. It runs
 *     the REAL deciding class over a double that applies the where the backend
 *     sends, and answers positive, sibling school, foreign tenant,
 *     impersonation and revocation (for an approver also: own work refused).
 *     Where the shipped grant source grants nothing, prove that refusal and
 *     bind a test source to that port only.
 *  4. Remove the guard locally, see the row fail, restore it.
 * NOT_PROVEN is closed: it may shrink and never grows.
 *
 * Rows decided by finance or dispatch guards run through the REAL guard over
 * the grant-store double below (service_role bypasses RLS, so the where is the
 * isolation):
 *  (1) positive: a live grant at A1 admits with scope exactly [A1], if a school
 *      role holds the declared capability;
 *  (2) sibling: naming A2 by query, body or header never puts A2 in scope;
 *  (3) foreign tenant: a same-principal grant in tenant B is refused;
 *  (4) revocation: a committed revocation refuses the NEXT request on the same
 *      guard and store (the grant is read per request, nothing is cached).
 * Impersonation is also refused. The adjustments guard is run as compiled (its
 * admission term answers 404 RELEASE.OPERATION.DISABLED before any grant read)
 * and again with ONLY its admission predicate held open.
 */
import {
  proveObservabilitySignals,
  proveStoredSchoolDuty,
} from './G3.3.observability-replay-rows.spec-helper';
import { HttpException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { controlAuthorityMatrix } from '../testing/control-authority-matrix.spec-helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { proveAccess } from './G3.3.access-rows.spec-helper';
import { CronSecretGuard } from '../guards/cron-secret.guard';
import { MFA_PROOF_MODE_KEY } from '../../auth/mfa-proof.decorator';
import { RecentReauthGuard } from '../../auth/recent-reauth.guard';
import { createSchedulerAuthorityMatrix } from '../testing/scheduler-authority-matrix.spec-helper';
import {
  FIRST_SCHOOL_ROLES,
  rolesHolding,
} from '../../auth/role-grants/first-school-role.catalogue';
import {
  FINANCE_ADJUSTMENTS_LIST_A,
  FINANCE_COLLECTION_APPROVAL_LIST_A,
  FINANCE_COLLECTION_LIST_A,
} from '../../auth/role-grants/role-grant-module-adapters';
import type { FinanceCollectionCapabilityId } from '../capabilities/finance-collection.capabilities';
import {
  FINANCE_COLLECTION_CAPABILITY_KEY,
  FinanceCollectionCapabilityGuard,
  type FinanceCollectionCapabilityAnyOf,
  type FinanceCollectionCapabilityNeed,
} from '../../finance-collection/finance-collection-capability.guard';
import { FinanceCollectionCapabilityService } from '../../finance-collection/finance-collection-capability.service';
import {
  FINANCE_ADJUSTMENTS_OPERATION_KEY,
  FinanceAdjustmentsAdmissionGuard,
} from '../../finance-adjustments/finance-adjustments-admission.guard';
import * as financeAdjustmentsCatalogue from '../../finance-adjustments/finance-adjustments.catalogue';
import { PrismaService } from '../../prisma/prisma.service';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import { FinanceRefundsController } from '../../finance/finance-refunds.controller';
import { RefundsService } from '../../finance/refunds.service';
import {
  LEGACY_REFUND_CAPABILITY,
  LegacyRefundDelegationService,
} from '../../finance/legacy-refund-delegation.service';
import { FinanceRefundsLedgerService } from '../../finance-adjustments/finance-refunds-ledger.service';
import { CommDispatchCapabilityGuard } from '../../communication/outbox/comm-dispatch-capability.guard';
import {
  COMM_CAPABILITY_GRANTS,
  DenyAllCommCapabilityGrants,
  type CommCapabilityRequest,
} from '../../communication/outbox/comm-capability-grants';
import {
  RELEASE_AUTHORITY_ADMISSION,
  type ReleaseAuthorityAdmission,
} from '../../release-authority/release-authority-gate.helper';
import {
  ADMIN_A,
  LEAF_A1,
  LEAF_A2,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import {
  compiledRoutesOf,
  loadAppModule,
  routeContext,
  routeGuards,
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';
import {
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';
import {
  proveAcademicRead,
  proveDrafterRead,
  proveLocalePolicy,
  proveSchoolCapability,
  proveTimetable,
} from './G3.3.school-rows.spec-helper';
import { proveApproverNomination } from './G3.3.approver-rows.spec-helper';
import {
  proveGuardianReview,
  provePausedAccess,
} from './G3.3.guardian-review-rows.spec-helper';
import { proveProgressionPolicy } from './G3.3.progression-rows.spec-helper';
import { proveOperatorClaimsRead } from './G3.3.operator-claims-rows.spec-helper';
import { proveOperatorChoices } from './G3.3.operator-choices-rows.spec-helper';
import { proveOperatorDraft } from './G3.3.operator-draft-rows.spec-helper';
import { proveAssignmentApprover } from './G3.3.assignment-rows.spec-helper';
import { proveHireExistingMember } from './G3.3.hire-rows.spec-helper';
import { proveRecruitmentStoredGrant } from './G3.3.recruitment-rows.spec-helper';
import { RECRUITMENT_STAFF_CATALOGUE_ENTRIES } from '../../release-catalogue/fragments/recruitment-staff.entries';
import { proveEmploymentRecord } from './G3.3.employment-rows.spec-helper';
import { proveSectionLink } from './G3.3.section-link-rows.spec-helper';
import { proveSchoolCapabilityGrant } from './G3.3.school-capability-grant-rows.spec-helper';
import { proveLinkedOption } from './G3.3.option-rows.spec-helper';
import {
  proveBodySchoolGrant,
  proveSchoolGrantDoor,
} from './G3.3.grant-door-rows.spec-helper';
import { proveResearchCatalogue } from './G3.3.research-catalogue-rows.spec-helper';
import { proveSchoolTypeOwner } from './G3.3.school-type-rows.spec-helper';
import { proveSchoolCapabilityRead } from './G3.3.school-capability-read-rows.spec-helper';
import { proveRetainedReport } from './G3.3.retained-report-rows.spec-helper';
import { proveRetentionRules } from './G3.3.retention-rule-rows.spec-helper';
import { proveTertiarySchool } from './G3.3.tertiary-rows.spec-helper';
import {
  proveLearnerRecord,
  proveSchoolRecord,
} from './G3.3.record-rows.spec-helper';
import {
  proveOpsSignal,
  provePlatformInvitation,
  proveReleaseControl,
  proveRoleGrant,
  proveSubscriptionTerms,
  proveTenantRestriction,
} from './G3.3.platform-rows.spec-helper';
import { provePlatformPricing } from './G3.3.pricing-rows.spec-helper';
import {
  proveAssetAlerts,
  proveAssetLot,
  proveDisabledCeremony,
  proveOfflineRecovery,
  proveProviderCallback,
  proveSecurityLockouts,
  proveSetupCompletion,
} from './G3.3.other-rows.spec-helper';
import { proveOwnResearch } from './G3.3.own-research-rows.spec-helper';
import {
  proveSelfCapabilities,
  proveSelfPasswordStatus,
  proveSelfProfile,
  proveSelfRoles,
} from './G3.3.self-rows.spec-helper';
import { proveNamedSafetyRead } from './G3.3.named-read-rows.spec-helper';
import { proveOperatorDutyRead } from './G3.3.performance-rows.spec-helper';
import { proveNotificationInbox } from './G3.3.notification-rows.spec-helper';
import { proveStepUp } from './G3.3.step-up-rows.spec-helper';
import {
  proveAssessmentListRead,
  proveStudentsListRead,
  proveTeacherGrantRead,
} from './G3.3.teacher-grant-rows.spec-helper';
import {
  proveWaveDefinition,
  proveWaveProgramme,
} from './G3.3.wave-a2-rows.spec-helper';
import { proveAlumniPolicy } from './G3.3.alumni-rows.spec-helper';
import {
  proveTvetRequest,
  proveTvetReview,
} from './G3.3.tvet-rows.spec-helper';
import { proveTvetCompetencyRead } from './G3.3.tvet-competency-read-rows.spec-helper';
import { proveTenantOwnerLifecycle } from './G3.3.tenant-owner-rows.spec-helper';
import { proveOwnerContractRead } from './G3.3.owner-contract-rows.spec-helper';
import { proveFeatureCatalogue } from './G3.3.feature-catalogue-rows.spec-helper';
import { proveWirePrerequisite } from './G3.3.wire-rows.spec-helper';
import { proveAlumniEvidence } from './G3.3.alumni-evidence-rows.spec-helper';
import { proveAdmissionsPolicy } from './G3.3.admissions-policy-rows.spec-helper';
import { proveDietLimit } from './G3.3.diet-limit-rows.spec-helper';
import { proveRegistrationRules } from './G3.3.registration-rules.spec-helper';
import { proveLmsGovernance } from './G3.3.governance-rows.spec-helper';
import { proveConductAssignment } from '../../disciplinary/conduct/conduct-assignment-g33.spec-helper';
import { proveConductAuthority } from '../../disciplinary/conduct/conduct-authority-g33.spec-helper';
import {
  proveEvidenceCollector,
  proveNamedApprover,
  proveRoundApprover,
  proveSecurityCapability,
  proveSecurityRoundSchool,
} from './G3.3.security-wave-rows.spec-helper';
import {
  proveBoundaryPublicationRefusal,
  proveReportCardDelivery,
} from './G3.3.delivery-wave-rows.spec-helper';
import { proveUniversityCourse } from './G3.3.university-course-rows.spec-helper';
import { proveRecordChoices } from './G3.3.choice-rows.spec-helper';
import { proveSubjectDesignation } from './G3.3.subject-designation-rows.spec-helper';

import { MODERATION_PROVERS } from './G3.3.moderation-rows.spec-helper';
import { proveCohortHolderRead } from './G3.3.cohort-holder-rows.spec-helper';
import {
  proveClientSecurityEvent,
  proveLevelByIdLabel,
  proveLevelCreateDoor,
  proveLevelHolderRead,
  proveLevelSchoolsRead,
} from './G3.3.grade-level-rows.spec-helper';
import { proveLmsGoverned } from './G3.3.lms-governed-rows.spec-helper';
import { proveRestrictedFund } from './G3.3.restricted-fund-rows.spec-helper';
import { proveContributionLink } from './G3.3.contribution-link-rows.spec-helper';
import { proveStoredSchoolCapability } from './G3.3.stored-school-rows.spec-helper';
import {
  proveCountryProfileRead,
  proveCountryPublisher,
  proveInstitutionCreate,
} from './G3.3.institution-country-rows.spec-helper';

const reflector = new Reflector();
const PROVERS = {
  TERTIARY_SCHOOL: proveTertiarySchool,
  ...MODERATION_PROVERS,
  RESTRICTED_FUND: proveRestrictedFund,
  CONTRIBUTION_LINK: proveContributionLink,
  LINKED_OPTION: proveLinkedOption,
  SCHOOL_TYPE_OWNER: proveSchoolTypeOwner,
  STORED_SCHOOL: proveStoredSchoolCapability,
  INSTITUTION_CREATE: proveInstitutionCreate,
  COUNTRY_PUBLISHER: proveCountryPublisher,
  COUNTRY_PROFILE_READ: proveCountryProfileRead,
  SCHOOL: proveSchoolCapability,
  LOCALE: proveLocalePolicy,
  TIMETABLE: proveTimetable,
  ACADEMIC_READ: proveAcademicRead,
  DRAFTER_READ: proveDrafterRead,
  ROLE_GRANT: proveRoleGrant,
  APPROVER_NOMINATION: proveApproverNomination,
  GUARDIAN_REVIEW: proveGuardianReview,
  GUARDIAN_PAUSED: provePausedAccess,
  PROGRESSION_POLICY: proveProgressionPolicy,
  SUBJECT_DESIGNATION: proveSubjectDesignation,
  SCHOOL_RECORD: proveSchoolRecord,
  LEARNER_RECORD: proveLearnerRecord,
  LMS_ACCESS: proveAccess,
  RECORD_CHOICES: proveRecordChoices,
  CONDUCT_AUTHORITY: proveConductAuthority,
  CONDUCT_ASSIGNMENT: proveConductAssignment,
  ASSIGNMENT_APPROVER: proveAssignmentApprover,
  HIRE_EXISTING_MEMBER: proveHireExistingMember,
  EMPLOYMENT_RECORD: proveEmploymentRecord,
  SECTION_LINK: proveSectionLink,
  // Review file: no accepted review on file.
  // supervisor ruling 2026-12-23, owner confirms before main
  LMS_GOVERNED: proveLmsGoverned,
  SCHOOL_CAPABILITY_GRANT: proveSchoolCapabilityGrant,
  SCHOOL_GRANT_DOOR: proveSchoolGrantDoor,
  OWN_RESEARCH: proveOwnResearch,
  RECRUITMENT_STORED_GRANT: proveRecruitmentStoredGrant,
  BODY_SCHOOL_GRANT: proveBodySchoolGrant,
  COHORT_HOLDER_READ: proveCohortHolderRead,
  LEVEL_HOLDER_READ: proveLevelHolderRead,
  LEVEL_SCHOOLS_READ: proveLevelSchoolsRead,
  LEVEL_BY_ID_LABEL: proveLevelByIdLabel,
  LEVEL_CREATE_DOOR: proveLevelCreateDoor,
  CLIENT_SECURITY_EVENT: proveClientSecurityEvent,
  STUDENTS_LIST_READ: proveStudentsListRead,
  NAMED_SAFETY_READ: proveNamedSafetyRead,
  RESEARCH_CATALOGUE: proveResearchCatalogue,
  SCHOOL_CAPABILITY_READ: proveSchoolCapabilityRead,
  RETAINED_REPORT: proveRetainedReport,
  RETENTION_RULE: proveRetentionRules,
  SUBSCRIPTION_TERMS: proveSubscriptionTerms,
  TENANT_RESTRICTION: proveTenantRestriction,
  RELEASE_CONTROL: proveReleaseControl,
  OPERATOR_DUTY_READ: proveOperatorDutyRead,
  PLATFORM_INVITATION: provePlatformInvitation,
  OPS_SIGNAL: proveOpsSignal,
  STORED_SCHOOL_DUTY: proveStoredSchoolDuty,
  OBSERVABILITY_SIGNALS: proveObservabilitySignals,
  OPERATOR_DRAFT: proveOperatorDraft,
  OPERATOR_CLAIMS_READ: proveOperatorClaimsRead,
  OPERATOR_CHOICES: proveOperatorChoices,
  PLATFORM_PRICING: provePlatformPricing,
  OFFLINE_RECOVERY: proveOfflineRecovery,
  ASSET_ALERTS: proveAssetAlerts,
  ASSET_LOT: proveAssetLot,
  SECURITY_LOCKOUTS: proveSecurityLockouts,
  SELF_ROLES: proveSelfRoles,
  SELF_PASSWORD: proveSelfPasswordStatus,
  NOTIFICATION_INBOX: proveNotificationInbox,
  SELF_PROFILE: proveSelfProfile,
  SELF_CAPABILITIES: proveSelfCapabilities,
  PROVIDER_CALLBACK: proveProviderCallback,
  SETUP_COMPLETION: proveSetupCompletion,
  DISABLED_CEREMONY: proveDisabledCeremony,
  TEACHER_GRANT_READ: proveTeacherGrantRead,
  ASSESSMENT_LIST_READ: proveAssessmentListRead,
  ACADEMIC_PROGRAMME: proveWaveProgramme,
  PARTICIPATION_DEFINITION: proveWaveDefinition,
  TVET_REQUEST_LABEL_GATED: proveTvetRequest,
  TVET_REVIEW_LABEL_GATED: proveTvetReview,
  TVET_COMPETENCY_READ: proveTvetCompetencyRead,
  REGISTRATION_RULES: proveRegistrationRules,
  LMS_GOVERNANCE: proveLmsGovernance,
  ALUMNI_POLICY: proveAlumniPolicy,
  WIRE_PREREQUISITE_ADMITS_NOBODY: proveWirePrerequisite,
  ALUMNI_EVIDENCE: proveAlumniEvidence,
  GUARDIAN_DIET_LIMIT: proveDietLimit,
  // Wiring wave b.
  NAMED_APPROVER: proveNamedApprover,
  ROUND_APPROVER: proveRoundApprover,
  EVIDENCE_COLLECTOR: proveEvidenceCollector,
  SECURITY_CAPABILITY: proveSecurityCapability,
  SECURITY_ROUND_SCHOOL: proveSecurityRoundSchool,
  REPORT_CARD_DELIVERY: proveReportCardDelivery,
  BOUNDARY_PUBLICATION_REFUSAL: proveBoundaryPublicationRefusal,
  ADMISSIONS_POLICY: proveAdmissionsPolicy,
  TENANT_OWNER_LIFECYCLE: proveTenantOwnerLifecycle,
  UNIVERSITY_COURSE: proveUniversityCourse,
  OWNER_CONTRACT: proveOwnerContractRead,
  FEATURE_CATALOGUE: proveFeatureCatalogue,
} satisfies Record<string, Prover>;

/** The kinds proven by the harness of this file rather than by PROVERS. */
type HarnessKind =
  | 'COLLECTION'
  | 'ADJUSTMENTS'
  | 'DISPATCH'
  | 'LEGACY_REFUND'
  | 'SCHEDULER'
  | 'SESSION'
  | 'CONTROL'
  | 'PROVISION';
type GuardKind = HarnessKind | keyof typeof PROVERS;

/** One id per line: a wave adds its own lines. See "HOW TO ADD A ROW". */
const ROWS: Readonly<Record<GuardKind, readonly string[]>> = {
  // J203, BM-242: stored grant and data scope. Review: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  RETAINED_REPORT: ['sync.retained_report.list', 'sync.retained_report.read'],
  // J203 / BM-345: the rule lane and the create lane run on the stored grant.
  RETENTION_RULE: [
    'sync.retained_report.create',
    'sync.retention_rule.state',
    'sync.retention_rule.draft',
    'sync.retention_rule.publish',
    'sync.retention_rule.terminate',
  ],
  // J094 / BM-348: the stored school grant decides calendar and enrolment access.
  // Review: no accepted review on file;
  // supervisor ruling 2026-12-23, owner confirms before main.
  TERTIARY_SCHOOL: [
    'tertiary.enrolment.offers',
    'tertiary.enrolment.list',
    'tertiary.enrolment.create',
    'tertiary.enrolment.allocate',
    'tertiary.academic_period.draft',
    'tertiary.academic_period.drafts',
    'tertiary.academic_period.publish',
    'tertiary.academic_period.versions',
    'tertiary.academic_period.effective',
  ],
  // Feature 09 FR-024.b: the stored grant at the case's school, in the service.
  // no accepted review on file; supervisor ruling
  // 2026-12-23, owner confirms before main.
  MODERATION_LIST: ['communication.moderation.case.list'],
  MODERATION_READ: ['communication.moderation.case.read'],
  MODERATION_TRIAGE: ['communication.moderation.case.triage'],
  MODERATION_DECISION: ['communication.moderation.case.decision'],
  MODERATION_APPEAL: ['communication.moderation.case.appeal'],
  MODERATION_APPEAL_OUTCOME: ['communication.moderation.case.appeal_outcome'],
  MODERATION_REMEDY_TARGETS: [
    'communication.moderation.decision.remedy_targets',
  ],
  MODERATION_RESTRICT: ['communication.moderation.decision.restrict'],
  MODERATION_RESTORE: ['communication.moderation.decision.restore'],
  // no accepted review on file;
  // supervisor ruling 2026-12-23, owner confirms before main.
  STORED_SCHOOL_DUTY: [
    'provider.callback.receipt.list',
    'provider.callback.receipt.read',
    'provider.callback.reconcile',
    'api.replay.status.read',
    'api.replay.effect.indeterminate_list',
    'api.replay.effect.reconcile',
  ],
  OBSERVABILITY_SIGNALS: ['ops.signals.read'],
  // J175: the stored link grant at the contribution's school.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  CONTRIBUTION_LINK: [
    'alumni.contribution.linkable_payment.list',
    'alumni.contribution.link-finance',
  ],
  RESTRICTED_FUND: [
    'finance.restricted_fund.draft',
    'finance.restricted_fund.update',
    'finance.restricted_fund.approve',
    'finance.restricted_fund.close',
    'finance.restricted_fund.list',
    'finance.restricted_fund.read',
    'finance.fund_allocation.settlement.list',
    'finance.fund_allocation.create',
    'finance.fund_allocation.correct',
  ],
  // P5-44, feature 62 IS-AC1..7 and feature 11: the stored school capability.
  // no accepted review on file; supervisor ruling
  // 2026-12-23, owner confirms before main.
  INSTITUTION_CREATE: ['institution.setup.create'],
  COUNTRY_PUBLISHER: ['platform.country_profile.publish'],
  COUNTRY_PROFILE_READ: [
    'settings.country_profile.list',
    'settings.country_profile.selection_read',
    'settings.country_profile.version_read',
    'settings.locale.contact_check',
    'settings.locale.name_check',
  ],
  STORED_SCHOOL: [
    'institution.operation_access.read',
    'institution.policy_draft.read',
    'institution.policy_draft.save',
    'institution.policy_version.list',
    'institution.policy_version.publish',
    'institution.taxonomy_draft.read',
    'institution.taxonomy_draft.save',
    'institution.taxonomy_version.list',
    'institution.taxonomy_version.publish',
    'settings.country_profile.select',
    'settings.labels.manage',
  ],
  // Feature 24 SV-8: the recorded owner of the tenant, in the handler.
  SCHOOL_TYPE_OWNER: [
    'school.institution_type.list',
    'school.institution_type.pick',
  ],
  STUDENTS_LIST_READ: ['students.picker.list'],
  // Feature 38 FR-015: no role; the stored named grant alone admits.
  RECRUITMENT_STORED_GRANT: RECRUITMENT_STAFF_CATALOGUE_ENTRIES.map(
    (e) => e.catalogue_operation_id,
  ).filter((id, i, all) => all.indexOf(id) === i),
  // Feature 77 FR-025 to FR-028: the school-named approver, in the service.
  RESEARCH_CATALOGUE: [
    'university.research_catalogue.activation_list',
    // J022 FR-029: the draft is proven by the same driven row.
    // Review file: no accepted review on file.
    // supervisor ruling 2026-12-23, owner confirms before main
    'university.research_catalogue.draft',
    'university.research_catalogue.activate',
    'university.research_catalogue.revoke',
  ],
  COHORT_HOLDER_READ: ['classes.class.read'],
  // Feature 77 FR-032: the student's own thesis routes.
  OWN_RESEARCH: [
    'university.research_thesis.submit',
    'university.research_thesis.own_project_list',
  ],
  // Feature 49 evidence routes held by a stored school capability. Ledger
  // BM-242. supervisor ruling 2026-12-23, owner confirms before main
  ALUMNI_EVIDENCE: [
    'alumni.metric_values_evidence.submit',
    'alumni.metric_values_evidence.publish',
    'alumni.metric_values_evidence.list',
    'alumni.metric_values_evidence.read',
    'alumni.geography_evidence.submit',
    'alumni.geography_evidence.publish',
    'alumni.geography_evidence.list',
    'alumni.geography_evidence.read',
    'alumni.journey_evidence.submit',
    'alumni.journey_evidence.publish',
    'alumni.journey_evidence.list',
    'alumni.journey_evidence.read',
    'alumni.evidence_receipt.measures',
    'alumni.evidence_receipt.list',
    'alumni.evidence_receipt.enter',
    'alumni.evidence_receipt.verify',
  ],
  SCHOOL_GRANT_DOOR: [
    'university.research_thesis.dvc_list',
    'university.research_thesis.dvc_stats',
    'university.research_thesis.dvc_pending_list',
    'finance.payment_status.list',
    'finance.payment_status.read',
    'employment.exit.read',
    'employment.exit_subject.list',
    'conduct.policy.publish',
    'conduct.policy_draft.create',
    'conduct.policy_draft.list',
    'transport.handover_authority.issue',
    'transport.handover_authority.revoke',
    'transport.handover_authority.list',
    'transport.handover_authority.learner.list',
  ],
  BODY_SCHOOL_GRANT: ['classes.class.create', 'academic.grade_level.create'],
  // Feature 88 FR-025: only the stored named course grant admits.
  UNIVERSITY_COURSE: [
    // BM-242 same stored-grant guard; no accepted review on file
    // supervisor ruling 2026-12-23, owner confirms before main
    'academic.structure.faculties',
    'academic.structure.departments',
    'academic.structure.manage',
    'academic.structure.faculty_rename',
    'academic.structure.department_create',
    'academic.structure.department_rename',
    'academic.structure.department_end',
    'university.course.list',
    'university.course.draft_list',
    'university.course.department_list',
    'university.course.draft',
    'university.course.draft_edit',
    'university.course.draft_discard',
    'university.course.publish',
    'university.course.retire',
  ],
  // AS-GL1 to AS-GL4: the screen's own ids.
  // Review file: no accepted review on file.
  // supervisor ruling 2026-12-23, owner confirms before main
  LEVEL_HOLDER_READ: ['academic.grade_level.list'],
  LEVEL_SCHOOLS_READ: ['academic.grade_level.schools'],
  LEVEL_CREATE_DOOR: ['academic.grade_level.add'],
  CLIENT_SECURITY_EVENT: ['security.client_event.record'],
  LEVEL_BY_ID_LABEL: [
    'academic.grade_level.read',
    'academic.grade_level.update',
    'academic.grade_level.delete',
  ],
  COLLECTION: [
    'finance.fee_item.create',
    'finance.fee_item.supersede',
    'finance.fee_policy_draft.create',
    'finance.fee_policy_draft.revise',
    'finance.fee_policy.publish',
    'finance.obligation.batch.create',
    'finance.obligation.batch.resume',
    'finance.settlement.allocate',
    'finance.credit.request',
    'finance.credit.decide',
    'finance.waiver.request',
    'finance.waiver.decide',
    'finance.provider.initiate',
    'finance.provider.reconcile',
    'finance.reversal.record',
    'finance.reversal.decide',
    'finance.reversal.list',
    'finance.dispute.open',
    'finance.dispute.resolve',
    'finance.due_policy.record',
  ],
  ADJUSTMENTS: [
    'finance.settlement.record_manual',
    'finance.settlement.get',
    'finance.correction.prepare',
    'finance.correction.approve',
    'finance.correction.list',
    'finance.correction.get',
    'finance.report.view',
    'finance.export.generate',
    'finance.export.retrieve',
    'finance.export.revoke',
    'finance.approval_policy.prepare',
    'finance.approval_policy.approve',
    'finance.collection_policy.prepare',
    'finance.plan_agreement.propose',
    'finance.plan_agreement.accept',
    'finance.plan_agreement.renegotiate',
    'finance.plan_agreement.missed',
    'finance.plan_referral.create',
    'finance.plan_referral.revoke',
    'finance.plan_referral.read',
    'aid.policy.publish',
    'aid.application.submit',
    'aid.decision.record',
    'aid.credit.apply',
    'aid.award.sponsor_link',
    'aid.award.sponsor_link_revoke',
    'aid.credit.sponsor_read',
    'aid.appeal.submit',
    'aid.appeal.decide',
  ],
  DISPATCH: ['communication.dispatch.accept'],
  LEGACY_REFUND: ['finance.refund.request'],
  SCHEDULER: [
    'scheduler.jobs.drain',
    'scheduler.payments.cleanup',
    'scheduler.subscriptions.lifecycle',
    'scheduler.events.retention',
    'scheduler.communication.outbox',
    'scheduler.principals.exit_fence',
    'scheduler.exports.generate',
    'scheduler.communication.evidence_expiry',
    'scheduler.audit.integrity',
    'scheduler.attendance.notice_dispatch',
  ],
  SESSION: [
    'auth.bff.web_session_status',
    'auth.bff.web_session_elevate',
    'auth.bff.web_session_mfa_challenge',
    'auth.bff.web_session_mfa_verify',
    'auth.bff.web_session_mfa_factors',
    'auth.bff.web_session_mfa_enroll',
    'auth.bff.web_session_mfa_replace',
    // J063 FR-027: own capability read, decided by the live session guard.
    'communication.capability.self.read',
  ],
  CONTROL: [
    'release.authority.admit_artifact',
    'release.authority.admit_profile',
    'release.authority.transition',
    'release.authority.recover',
    'release.authority.change_cohort',
    'release.authority.lookup',
  ],
  PROVISION: ['platform.tenant.provision'],
  TEACHER_GRANT_READ: ['assessments.assessment.read'],
  ASSESSMENT_LIST_READ: ['assessments.assessment.list'],
  LINKED_OPTION: ['academic.options.mine', 'academic.options.propose'],
  SCHOOL: [
    // J109/J110: school grant routes; BM-242.
    // No receipt for the completion yet. Earlier check: verifier-procurement-87db51c28f.json.
    // Review: no accepted review on file
    // supervisor ruling 2026-12-23, owner confirms before main
    'finance.supplier.list',
    'finance.supplier.change',
    'finance.purchase_currency.change',
    'finance.purchase.list',
    'finance.purchase.submit',
    'finance.purchase.decide',
    'academic.options.list',
    'academic.options.draft',
    'academic.options.publish',
    'academic.options.select',
    'academic.options.confirm',
    'academic.options.withdraw',
    'academic.cohort.list',
    'publication.policy.template.read',
    'publication.policy.draft.read',
    'publication.policy.draft.create',
    'publication.policy.sign',
    'identity.session.principal.revoke_all',
    'academic.assessment_assignment.list_mine',
    'academic.assessment_assignment.list_school',
    'academic.assessment_definition.list',
    'academic.institution_level.set',
    'classes.class_form.class_list',
    'classes.class_form.grade_level_list',
    'enrolment.batch.create',
    'enrolment.batch.commit',
    'enrolment.batch.cancel',
    'enrolment.batch.item.supersede',
    'enrolment.batch.read',
    'enrolment.batch.item.list',
    'publication.grade.review_queue.read',
    'publication.grade.awaiting.read',
    'publication.grade.draft.cohort.read',
    'enrolment.batch.options.read',
    'identity.invitation.issue',
    'identity.invitation.revoke',
    'identity.invitation.reissue',
    'identity.recovery_link.issue',
    'learner.onboard.create',
    'publication.policy.current.read',
    'academic.year.create',
    'academic.year.choices_read',
    'academic.assignment.staff_choices_read',
    'academic.calendar.draft',
    'academic.calendar.publish',
    'academic.cohort.publish',
    'academic.cohort.supersede',
    'academic.assignment.assign',
    'academic.assignment.supersede',
    'academic.assignment.end',
    // The read of who may be assigned, beside the assignment write.
    // Ledger BM-147. Review file: merge-receipts/verifier-assign-holder-0ad48d5fce.json.
    // supervisor ruling 2026-12-23, owner confirms before main
    'timetable.assignable_teacher.list',
    // Reason: school-scoped rows of members reads 2b (87a23b6c71) and class
    // teacher (edb1da921a). Ledger BM-172.
    // Review file: merge-receipts/verifier-integration4-744e86ccf6.json.
    // supervisor ruling 2026-12-23, owner confirms before main
    'academic.assignment.staff_choices',
    'academic.calendar.list',
    'academic.calendar.validation',
    'academic.assignment.list',
    'academic.class_teacher.list',
    'academic.class_teacher.assign',
    'academic.class_teacher.clear',
    'enrolment.prerequisite-policy.draft',
    'enrolment.prerequisite-policy.publish',
    'enrolment.prerequisite.authorize',
    'enrolment.membership.create',
    // Feature 31 enrolment reads: the enrolment capability of one school.
    'enrolment.prerequisite-policy.read',
    'enrolment.prerequisite-policy.published-kinds',
    'enrolment.prerequisite.list',
    'enrolment.membership.list',
    // Feature 31 submitted-register correction and reopening.
    'attendance.register.mark.correct',
    'attendance.register.reopen',
    'enrolment.cohort_section_link.draft',
    'enrolment.cohort_section_link.section_options',
    'progression.enrolment.withdraw',
    'attendance.policy.draft',
    'attendance.policy.publish',
    'attendance.session.open',
    'attendance.session.commit',
    'attendance.mark.correct',
    'attendance.policy.list',
    'attendance.policy.current',
    'attendance.commit.read',
    // School-scoped read behind the capability guard (feature 31 FR-047).
    // Ledger BM-128; review merge-receipts/verifier-class-list-b1381a0371.json;
    // supervisor ruling 2026-12-23, owner confirms before main.
    'attendance.class.markable_list',
    'attendance.session.list',
    'attendance.session.read',
    'attendance.session.roster',
    'academic.assessment_definition.define',
    'academic.assessment_definition.change',
    'publication.grade.submit',
    'publication.grade.correct',
    'publication.grade.withdraw',
    'publication.grade.draft.save',
    'publication.grade.decide',
    'publication.grade.publish',
    'enrolment.existing_batch.validate',
    'enrolment.existing_batch.commit',
    'enrolment.existing_batch.read',
    'enrolment.existing_batch.items',
    'enrolment.existing_batch.cancel',
  ],
  LOCALE: [
    'academic.subject.list',
    'academic.level_structure.list',
    'academic.level_structure.in_force',
    'academic.subject.in_force',
    'academic.level_structure.read',
    'academic.subject.read',
    'academic.locale_policy.read',
    'locale.schema_variant.in_force_list',
    'academic.level_structure.create',
    'academic.level_structure.supersede',
    'academic.subject.create',
    'academic.subject.supersede',
    'academic.subject.archive',
  ],
  TIMETABLE: [
    'timetable.draft.create',
    'timetable.draft.read',
    'timetable.version.list',
    'timetable.version.exceptions_read',
    'timetable.draft.publish',
    'timetable.version.deliveries_read',
    'timetable.version.current_read',
    'timetable.version.student_projection_read',
    'timetable.version.withdraw',
    'timetable.policy.create',
    'timetable.policy.current_read',
    'timetable.version.exception_record',
    'timetable.utilization.read',
  ],
  ACADEMIC_READ: [
    'publication.grade.published.read',
    'publication.grade.history.read',
  ],
  // Reason: the draft assessment read of the grade chain member (76c8b93981).
  // Ledger BM-172. Review file: merge-receipts/verifier-integration4-744e86ccf6.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  DRAFTER_READ: ['publication.grade.draft.assessments.read'],
  ROLE_GRANT: ['access.role_grant.issue', 'access.role_grant.revoke'],
  SUBJECT_DESIGNATION: [
    'academic.subject_catalogue.draft',
    'academic.subject_catalogue.draft_list',
    'academic.subject_catalogue.publish',
  ],
  PROGRESSION_POLICY: [
    'progression.policy.version.draft',
    'progression.policy.version.approve',
    'progression.policy.versions.list',
    'progression.policy.version.read',
    'progression.policy.reference.add',
    'progression.policy.references.list',
  ],
  // Review file: no accepted review on file.
  // supervisor ruling 2026-12-23, owner confirms before main
  LMS_GOVERNED: [
    'lms.discussion.hold.draft',
    'lms.discussion.retention_plan.draft',
    'lms.offline.quiz.proof.draft',
    'lms.governed.record.publish',
    'lms.governed.record.list',
    'lms.governed.record.post_options',
  ],
  SECTION_LINK: [
    'enrolment.cohort_section_link.publish',
    'enrolment.cohort_section_link.list',
  ],
  GUARDIAN_REVIEW: ['guardian.review.list', 'guardian.review.decide'],
  GUARDIAN_PAUSED: ['guardian.access.paused.list'],
  APPROVER_NOMINATION: [
    'access.named_approver.read',
    'access.named_approver.issue',
    'access.named_approver.withdraw',
  ],
  NAMED_SAFETY_READ: ['conduct.safety_assignment.list'],
  // Feature 62 SR-011, feature 03 FR-020: a drafting grant or nomination.
  RECORD_CHOICES: ['school.record_choices.read'],
  SCHOOL_RECORD: [
    'staffing.department_membership.version.draft',
    'staffing.department_membership.version.publish',
    'staffing.department_membership.version.list',
    'staffing.subject_assignment.version.draft',
    'staffing.subject_assignment.version.publish',
    'staffing.subject_assignment.version.list',
    'institution.milestone_definition.version.draft',
    'institution.milestone_definition.version.publish',
    'institution.milestone_definition.version.list',
  ],
  // J145/J146: exercise both nominees through every mounted operation.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  LMS_ACCESS: ['lms.access.list', 'lms.access.draft', 'lms.access.publish'],
  LEARNER_RECORD: [
    'learner.achievement_record.version.draft',
    'learner.certificate_record.version.draft',
    'learner.team_membership_record.version.draft',
    'learner.record.version.publish',
    'learner.record.version.list',
  ],
  // Feature 60: the school-named conduct approver, proven by
  // G3.3.conduct-rows.spec-helper.ts.
  // supervisor ruling 2026-12-23, owner confirms before main. Review file:
  // no accepted review on file; ledger BM-402.
  CONDUCT_ASSIGNMENT: [
    'conduct.assignment_draft.list',
    'conduct.assignment_draft.create',
    'conduct.assignment_draft.approve',
    'conduct.safety_measure.list',
    'conduct.grant_record.list',
    'conduct.measure_responsibility.list',
    'conduct.measure_responsibility.end',
    'conduct.measure_responsibility.own_list',
  ],
  CONDUCT_AUTHORITY: [
    'conduct.purpose_grant.list',
    'conduct.authority_candidate.list',
    'conduct.purpose_grant.issue',
    'conduct.purpose_grant.renew',
    'conduct.purpose_grant.withdraw',
    'conduct.safety_assignment.appoint',
    'conduct.safety_assignment.revoke',
    'conduct.safety_assignment.reinstate',
  ],
  ASSIGNMENT_APPROVER: [
    'boarding.welfare_assignments.decide',
    'boarding.welfare_assignments.history',
    'boarding.placement_assignments.decide',
    'boarding.placement_assignments.history',
    'staff.hr_assignments.decide',
    'staff.hr_assignments.history',
  ],
  // Reason: the two hire routes, proven by G3.3.hire-rows.spec-helper.ts.
  // Ledger BM-070. Review file: merge-receipts/verifier-projection-follow-ups-645b28868a.json
  // supervisor ruling 2026-12-23, owner confirms before main
  SCHOOL_CAPABILITY_READ: [
    'access.school_capability.catalogue.read',
    'access.school_capability.grant.read',
    'access.school_capability.grantee.read',
  ],
  // Feature 17 employment records (G3.3.employment-rows.spec-helper.ts).
  // Ledger BM-242. Review file: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  EMPLOYMENT_RECORD: [
    'employment.record.choices_read',
    'employment.record.create',
    'employment.record.duplicate_list',
    'employment.record.exit_cancel',
    'employment.record.exit_schedule',
    'employment.record.link_confirm',
    'employment.record.link_list',
    'employment.record.link_proposal_list',
    'employment.record.link_propose',
    'employment.record.link_record',
    'employment.record.list',
    'employment.record.partition_read',
    'employment.record.partition_write',
    'employment.record.read',
    'employment.record.version',
  ],
  HIRE_EXISTING_MEMBER: [
    'employment.existing_member.candidates.read',
    'employment.existing_member.hire',
  ],
  // Feature 36 FR-013 to FR-017a: the recorded owner's school and transfer
  // routes (G3.3.tenant-owner-rows.spec-helper.ts).
  TENANT_OWNER_LIFECYCLE: [
    'organization.school.create',
    'organization.school.rename',
    'organization.school.archive',
    'organization.school.move',
    'organization.school.topology_read',
    'organization.staff.transfer',
    'organization.staff.transfer_candidates_read',
  ],
  // Feature 36 J108 (G3.3.owner-contract-rows.spec-helper.ts).
  OWNER_CONTRACT: ['owner.billing.contract_read'],
  // J111 (ledger BM-346). Review file: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  FEATURE_CATALOGUE: [
    'platform.feature_catalogue.list',
    'platform.feature_catalogue.draft',
    'platform.feature_catalogue.publish',
  ],
  SCHOOL_CAPABILITY_GRANT: [
    'access.school_capability.issue',
    'access.school_capability.withdraw',
  ],
  SUBSCRIPTION_TERMS: [
    'platform.tenant.subscription_activate',
    'platform.tenant.activation_offers_read',
  ],
  TENANT_RESTRICTION: [
    'platform.tenant.restrict',
    'platform.tenant.restriction_lift',
  ],
  // Feature 55 AC-J056-3 (ledger BM-242).
  // Review file: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  OPERATOR_DUTY_READ: [
    'platform.performance.read',
    'platform.performance.database_size_read',
  ],
  RELEASE_CONTROL: [
    'release.control.admit_manifest',
    'release.control.activate_manifest',
    'release.control.rollback_manifest',
    'release.control.emergency_disable',
    'release.control.list_receipts',
  ],
  PLATFORM_INVITATION: ['identity.platform_administrator.invitation_issue'],
  OPS_SIGNAL: ['operations.signal.journey.read'],
  OPERATOR_DRAFT: ['profile.locale.evidence_submit', 'release.manifest.draft'],
  OPERATOR_CLAIMS_READ: ['profile.claims.tenant_read'],
  OPERATOR_CHOICES: [
    'profile.operator_choices.schools',
    'profile.operator_choices.profiles',
    'profile.operator_choices.cohorts',
    'release.cohort_membership.signed_change_list',
  ],
  PLATFORM_PRICING: [
    'platform.pricing.version.list',
    'platform.pricing.version.in_force_read',
    'platform.pricing.version.draft',
    'platform.pricing.version.approve',
    'platform.pricing.school_offer.draft',
    'platform.pricing.school_offer.approve',
    'platform.plan_entitlements.list',
    'platform.plan_entitlements.choices',
    'platform.plan_entitlements.read',
    'platform.plan_entitlements.draft',
    'platform.plan_entitlements.publish',
  ],
  OFFLINE_RECOVERY: [
    'sync.reconciliation.conflict_read',
    'legacy.sync.table_push',
    'legacy.sync.record_create',
    'legacy.sync.record_update',
    'legacy.sync.record_delete',
    'legacy.sync.offline_pack',
  ],
  ASSET_ALERTS: ['asset.alert.list'],
  ASSET_LOT: ['asset.stock.lot.quarantine_expired'],
  SECURITY_LOCKOUTS: ['security.lockouts.read'],
  SELF_ROLES: ['identity.self.roles.read'],
  SELF_PASSWORD: ['identity.self.password_status.read'],
  NOTIFICATION_INBOX: [
    'notification.inbox.list',
    'notification.inbox.unread-count',
    'notification.inbox.mark-read',
  ],
  SELF_PROFILE: ['identity.self.profile.read'],
  SELF_CAPABILITIES: ['identity.self.capabilities.read'],
  PROVIDER_CALLBACK: ['finance.provider.callback'],
  SETUP_COMPLETION: ['auth.bff.setup_complete'],
  DISABLED_CEREMONY: ['auth.oauth.provider_callback'],
  ACADEMIC_PROGRAMME: [
    'university.programme.draft',
    'university.programme.publish',
    'university.programme.draft_list',
    'university.programme.list',
  ],
  PARTICIPATION_DEFINITION: [
    'analytics.participation_definition.draft',
    'analytics.participation_definition.publish',
    'analytics.participation_definition.draft_list',
    'analytics.participation_definition.version_list',
  ],
  // The three kinds below claim no admission. Reason: RolesGuard reads a role
  // label for the TVET and wire routes, and the activation register refuses
  // the wire routes, so no grant-only holder is admitted. Ledger BM-W08 (TVET)
  // and BM-W09 (wire). Review file:
  // merge-receipts/verifier-wave-c1-delta-c227f6f579.json. supervisor ruling
  // 2026-12-23, owner confirms before main.
  TVET_REQUEST_LABEL_GATED: [
    'tvet.assessor_qualification_request.create',
    'tvet.assessor_qualification_request.list',
    'tvet.placement_record_request.create',
    'tvet.placement_record_request.list',
  ],
  TVET_REVIEW_LABEL_GATED: [
    'tvet.assessor_qualification_request.review',
    'tvet.placement_record_request.review',
  ],
  // J158/J159 school rule decisions: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  REGISTRATION_RULES: [
    'tertiary.registration_rules.history',
    'tertiary.registration_rules.record',
  ],
  // J143/J144/J190: the real guard, each family, every mounted operation.
  // Review file: merge-receipts/verifier-codex-old-governance-land.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  LMS_GOVERNANCE: [
    'lms.governance.record.sources',
    'lms.governance.record.history',
    'lms.governance.record.publish',
  ],
  TVET_COMPETENCY_READ: [
    'tvet.competency.rule_version.read',
    'tvet.competency.attempt.list',
    'tvet.competency.award.decision.list',
  ],
  ALUMNI_POLICY: [
    'alumni.directory_disclosure_policy.draft',
    'alumni.directory_disclosure_policy.publish',
    'alumni.directory_disclosure_policy.list',
    'alumni.cost_owner_approval.request',
    'alumni.cost_owner_approval.revoke',
    'alumni.cost_owner_approval.approve',
    'alumni.cost_owner_approval.list',
  ],
  WIRE_PREREQUISITE_ADMITS_NOBODY: [
    'alumni.wire_prerequisite.list',
    'alumni.wire_prerequisite.draft',
    'alumni.wire_prerequisite.publish',
  ],
  ADMISSIONS_POLICY: [
    'admissions.evidence_criteria.record.list',
    'admissions.evidence_criteria.record.create',
    'admissions.evidence_criteria.version.publish',
    'admissions.offer_terms.record.list',
    'admissions.offer_terms.record.create',
    'admissions.offer_terms.version.publish',
    'admissions.expiry_policy.record.list',
    'admissions.expiry_policy.record.create',
    'admissions.expiry_policy.version.publish',
    'admissions.capacity.record.list',
    'admissions.capacity.record.create',
    'admissions.capacity.version.publish',
  ],
  GUARDIAN_DIET_LIMIT: [
    'boarding.diet_limit.declare',
    'boarding.diet_limit.list',
    'boarding.diet_limit.withdraw',
  ],
  NAMED_APPROVER: [
    'security.entry_procedure.draft.create',
    'security.entry_procedure.publish',
    'security.entry_procedure.draft.read',
    'security.entry_procedure.version.read',
    'security.entry_procedure.in_force.read',
    'security.retention_policy.draft.create',
    'security.retention_policy.publish',
    'security.retention_policy.draft.read',
    'security.retention_policy.version.read',
    'security.retention_policy.in_force.read',
  ],
  ROUND_APPROVER: [
    'security.round.assignment.issue',
    'security.round.assignment.read',
    'security.round.assignment.revoke',
    'security.round.assignment.reassign',
    'security.round.assignment.officer_choices',
    'security.round.assignment.round_choices',
  ],
  SECURITY_ROUND_SCHOOL: [
    'security.round.school.read',
    'security.round.school.record',
  ],
  EVIDENCE_COLLECTOR: [
    'audit.operation_evidence.publish',
    'audit.operation_evidence.read',
  ],
  SECURITY_CAPABILITY: [
    'facility.workorder_type.publish',
    'facility.workorder_type.draft.create',
    'facility.workorder_type.draft.publish',
    'facility.workorder_type.draft.read',
    'facility.workorder_type.read',
    // Ledger BM-242: the J133 screen's work-order list, own pending row.
    'facility.workorder.read',
    'facility.workorder.safety.record',
    'facility.workorder.safety.read',
  ],
  REPORT_CARD_DELIVERY: [
    'reportcard.delivery.policy.draft.create',
    'reportcard.delivery.policy.draft.read',
    'reportcard.delivery.policy.publish',
    'reportcard.delivery.policy.version.read',
    'reportcard.delivery.observation.record',
    'reportcard.delivery.observation.read',
  ],
  BOUNDARY_PUBLICATION_REFUSAL: ['offline.boundary.manifest.publish'],
};

/** Routes that declare RecentReauthGuard: their step-up is proven too. */
const STEP_UP: readonly string[] = [
  'platform.tenant.subscription_activate',
  'platform.tenant.activation_offers_read',
  'identity.platform_administrator.invitation_issue',
  'identity.invitation.issue',
  'identity.invitation.revoke',
  'identity.invitation.reissue',
  'identity.recovery_link.issue',
  'access.role_grant.issue',
  'access.role_grant.revoke',
  'access.named_approver.issue',
  'access.named_approver.withdraw',
  'access.school_capability.issue',
  'access.school_capability.withdraw',
  'access.duty_rules.platform.draft',
  'access.duty_rules.platform.approve',
  'access.duty_rules.platform.publish',
  'employment.record.exit_schedule',
  'employment.record.exit_cancel',
  'employment.record.link_confirm',
  'access.duty_rules.school.draft',
  'access.duty_rules.school.approve',
  'access.duty_rules.school.publish',
];

/** Routes that declare @RequireMfaProof; the global MfaPolicyGuard enforces it. */
const MFA_PROOF: readonly string[] = [
  // J203, BM-242: retained metadata requires MFA. Review: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'sync.retained_report.list',
  'sync.retained_report.read',
  // J203 / BM-345: the keep and the publish carry a second factor.
  'sync.retained_report.create',
  'sync.retention_rule.draft',
  'sync.retention_rule.publish',
  'sync.retention_rule.state',
  'sync.retention_rule.terminate',
  'platform.plan_entitlements.draft',
  'platform.plan_entitlements.publish',
  'platform.tenant.subscription_activate',
  'platform.tenant.activation_offers_read',
  'identity.platform_administrator.invitation_issue',
  'platform.pricing.version.draft',
  'platform.pricing.version.approve',
  'platform.pricing.school_offer.draft',
  'platform.pricing.school_offer.approve',
  'profile.cells.draft',
  'profile.cells.publish',
];

/** The only ids NOT_PROVEN may hold. Entries leave; none is ever added. */
const NOT_PROVEN_CLOSED: readonly string[] = [
  'meta.health.liveness',
  'meta.health.readiness',
  'meta.version_policy.check',
  'public.lead.contact_submit',
  'auth.bff.web_session_login',
  'auth.bff.web_session_refresh',
  'auth.bff.web_session_logout',
];

/** No principal or tenant authority is exercised for these; guard list pinned. */
const NOT_PROVEN: Readonly<
  Record<string, { guards: string[]; reason: string }>
> = {
  'meta.health.liveness': {
    guards: [],
    reason: 'anonymous liveness probe; no principal or capability',
  },
  'meta.health.readiness': {
    guards: [],
    reason: 'anonymous readiness probe; no principal or capability',
  },
  'meta.version_policy.check': {
    guards: [],
    reason: 'public app version policy; no principal or capability',
  },
  'public.lead.contact_submit': {
    guards: [],
    reason: 'public lead intake; no principal or capability',
  },
  'auth.bff.web_session_login': {
    guards: ['AbuseBudgetGuard', 'PasswordLoginBudgetGuard'],
    reason: 'credential login creates the session; no grant to scope yet',
  },
  'auth.bff.web_session_refresh': {
    guards: [],
    reason:
      'session refresh is authenticated by the BFF cookie, not a capability guard',
  },
  'auth.bff.web_session_logout': {
    guards: [],
    reason:
      'session logout is authenticated by the BFF cookie, not a capability guard',
  },
};

interface Row {
  readonly id: string;
  readonly route: CompiledRoute;
  readonly guard: HarnessKind;
  /** A school role holding the declared need, or undefined (none does). */
  readonly holder: string | undefined;
}

const SCHOOL_ROLES = FIRST_SCHOOL_ROLES.filter(
  (r) => r !== 'platform_operator',
);
const DISABLED = `404 ${ErrorCode.RELEASE_OPERATION_DISABLED}`;
const ADJ_DENIED = `403 ${ErrorCode.FINANCE_CAPABILITY_DENIED}`;
const DISPATCH_DENIED = `403 ${ErrorCode.OPERATION_NOT_PERMITTED}`;
const MESSAGE_REF = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const AUDIENCE_REF = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeef';
const CONVERSATION_REF = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeef0';
const SIBLING_NAMED: Record<string, unknown>[] = [
  { query: { organization_id: LEAF_A2, school_id: LEAF_A2 } },
  { body: { organization_id: LEAF_A2, school_id: LEAF_A2 } },
  { headers: { 'x-school-id': LEAF_A2 } },
];

const compiledById = new Map<string, CompiledRoute>();

function collectionCapabilities(
  declared:
    | FinanceCollectionCapabilityId
    | FinanceCollectionCapabilityNeed
    | FinanceCollectionCapabilityAnyOf
    | undefined,
): string[] {
  if (declared === undefined) return [];
  if (typeof declared === 'string')
    return [FINANCE_COLLECTION_LIST_A[declared]].filter(
      (c): c is NonNullable<typeof c> => c !== undefined,
    );
  if ('anyOf' in declared)
    return declared.anyOf.flatMap((id) => collectionCapabilities(id));
  const mapped =
    declared.duty === 'APPROVE'
      ? FINANCE_COLLECTION_APPROVAL_LIST_A[declared.capability]
      : FINANCE_COLLECTION_LIST_A[declared.capability];
  return mapped === undefined ? [] : [mapped];
}

function holderOf(capabilities: readonly string[]): string | undefined {
  return capabilities
    .flatMap((c) => rolesHolding(c))
    .find((r) => r !== 'platform_operator');
}

/** The harness row: the route must carry the guard the harness then runs. */
function rowOf(id: string, guard: HarnessKind): Row {
  const route = compiledById.get(id);
  if (!route) throw new Error(`${id}: no compiled handler`);
  let holder: string | undefined;
  if (guard === 'DISPATCH') {
    requireGuard(route, CommDispatchCapabilityGuard);
    holder = 'dispatch-test-source';
  } else if (guard === 'COLLECTION') {
    requireGuard(route, FinanceCollectionCapabilityGuard);
    const declared = reflector.getAllAndOverride<
      Parameters<typeof collectionCapabilities>[0]
    >(FINANCE_COLLECTION_CAPABILITY_KEY, [route.handler, route.controller]);
    holder = holderOf(collectionCapabilities(declared));
  } else if (guard === 'ADJUSTMENTS') {
    requireGuard(route, FinanceAdjustmentsAdmissionGuard);
    const op = reflector.get<string | undefined>(
      FINANCE_ADJUSTMENTS_OPERATION_KEY,
      route.handler,
    );
    holder = holderOf(op ? (FINANCE_ADJUSTMENTS_LIST_A[op] ?? []) : []);
  } else if (guard === 'LEGACY_REFUND') {
    requireHandler(route, FinanceRefundsController, 'createRefund');
    holder = holderOf(collectionCapabilities('finance.refund.request'));
  } else if (guard === 'SCHEDULER') {
    requireGuard(route, CronSecretGuard);
  }
  return { id, route, guard, holder };
}

// ---------------------------------------------------------------------------
// Grant store double that APPLIES the where the backend sends.
// ---------------------------------------------------------------------------
type Rec = Record<string, unknown>;

function matchValue(actual: unknown, want: unknown): boolean {
  if (want === null) return actual === null || actual === undefined;
  if (want instanceof Date) return actual instanceof Date && +actual === +want;
  if (want && typeof want === 'object') {
    return Object.entries(want as Rec).every(([op, v]) => {
      if (op === 'in') return (v as unknown[]).includes(actual);
      if (op === 'gt') return (actual as Date) > (v as Date);
      if (op === 'lte') return (actual as Date) <= (v as Date);
      throw new Error(`unmodelled operator ${op}`);
    });
  }
  return actual === want;
}

function matches(row: Rec, where: Rec = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (want === undefined) return true;
    if (key === 'OR') return (want as Rec[]).some((w) => matches(row, w));
    return matchValue(row[key], want);
  });
}

interface Store {
  /** The PrismaService double; Nest DI injects it through useValue. */
  prisma: Rec;
  grants: Rec[];
  revocations: Rec[];
  reads: { count: number };
  dispatchRequests: CommCapabilityRequest[];
}

function store(): Store {
  const grants: Rec[] = [];
  const revocations: Rec[] = [];
  const reads = { count: 0 };
  const dispatchRequests: CommCapabilityRequest[] = [];
  const table = (data: Rec[]) => ({
    findFirst: (a: { where: Rec }) =>
      Promise.resolve(data.find((r) => matches(r, a.where)) ?? null),
    findMany: (a?: { where?: Rec; take?: number }) => {
      reads.count += 1;
      return Promise.resolve(
        data.filter((r) => matches(r, a?.where)).slice(0, a?.take),
      );
    },
  });
  const prisma = {
    // The SEC-038 settlement fence stamps an authority-generation snapshot at admission.
    authority_generations: { findMany: () => Promise.resolve([]) },
    access_grants: table(grants),
    access_grant_revocations: table(revocations),
    comm_dispatch_audiences: table([
      {
        id: AUDIENCE_REF,
        tenant_id: TENANT_A,
        sender_principal_id: PRINCIPAL_A1,
        organization_id: LEAF_A1,
        conversation_id: CONVERSATION_REF,
        purpose: 'guardian_messaging',
        locale: 'en',
        // Feature 09: dispatch admits a published audience only.
        published_by: 'school-named-publisher',
      },
    ]),
    conversation_messages: table([
      {
        id: MESSAGE_REF,
        tenant_id: TENANT_A,
        sender_id: PRINCIPAL_A1,
        conversation_id: CONVERSATION_REF,
        is_deleted: false,
        content: 'Meeting tomorrow',
      },
    ]),
    conversation_participants: table([
      {
        id: 'participant',
        tenant_id: TENANT_A,
        conversation_id: CONVERSATION_REF,
        user_id: PRINCIPAL_A1,
        left_at: null,
      },
    ]),
    communication_language_activations: table([
      { id: 'language', tenant_id: TENANT_A, language_code: 'en' },
    ]),
    comm_moderation_restrictions: table([]),
    comm_moderation_steps: table([]),
    organizations: table(
      [LEAF_A1, LEAF_A2].map((id) => ({
        id,
        tenant_id: TENANT_A,
        type: 'school',
        is_active: true,
        archived_at: null,
      })),
    ),
  };
  return { prisma, grants, revocations, reads, dispatchRequests };
}

let grantSeq = 0;
function grant(s: Store, tenant: string, school: string, role: string): string {
  grantSeq += 1;
  const id = `grant-${grantSeq}`;
  s.grants.push({
    id,
    tenant_id: tenant,
    scope_kind: 'SCHOOL',
    organization_id: school,
    principal_id: PRINCIPAL_A1,
    role,
    // An explicit capability in the test source, NOT authority from a role label.
    capability:
      role === 'dispatch-test-source' ? 'communication.dispatch' : null,
    status: 'ACTIVE',
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_to: null,
  });
  return id;
}

type Req = Rec & {
  organizationScope?: { organizationIds: string[] };
  financeAdjustmentsPrincipal?: { organizationId: string };
};

/** The request after authentication, carrying the ADR-007 ingress decision. */
function request(row: Row, extra: Rec = {}): Req {
  const binding = row.route.binding;
  const admission: ReleaseAuthorityAdmission = {
    target_key: 'census-target',
    manifest_digest: null,
    generation: 1n,
    operation_id: `backend:${binding}`,
    stream_bound: null,
  };
  return {
    method: binding.slice(0, binding.indexOf(' ')),
    user: { sub: PRINCIPAL_A1, tenant_id: TENANT_A },
    headers: {},
    params: {},
    query: {},
    body:
      row.guard === 'DISPATCH'
        ? { message_ref: MESSAGE_REF, audience_ref: AUDIENCE_REF }
        : {},
    [RELEASE_AUTHORITY_ADMISSION]: admission,
    ...extra,
  };
}

/**
 * The real guard, built by Nest DI: the store double is the PrismaService
 * useValue, so no constructor is called by hand and no type is cast.
 */
async function guardFor(row: Row, s: Store, defaultDispatchGrants = false) {
  if (row.guard === 'LEGACY_REFUND') {
    // The delegated route decides authority in its handler, not in a route
    // capability guard. Use the real controller/service and the same live
    // capability provider as FinanceModule; an unmapped capability stays denied.
    const ledgerRequest = jest.fn();
    const moduleRef = await Test.createTestingModule({
      controllers: [FinanceRefundsController],
      providers: [
        LegacyRefundDelegationService,
        FinanceCollectionCapabilityService,
        { provide: PrismaService, useValue: s.prisma },
        { provide: RefundsService, useValue: {} },
        {
          provide: FinanceRefundsLedgerService,
          useValue: { request: ledgerRequest },
        },
        {
          provide: LEGACY_REFUND_CAPABILITY,
          useExisting: FinanceCollectionCapabilityService,
        },
      ],
    }).compile();
    return {
      canActivate: async (context: ReturnType<typeof routeContext>) => {
        try {
          await moduleRef.get(FinanceRefundsController).createRefund(
            context.switchToHttp().getRequest<RoleScopedRequest>(),
            {
              payment_id: MESSAGE_REF,
              amount: '1.00',
              reason: 'Census refund authority probe',
              custody_evidence_ref: 'cash-voucher-1',
            },
            `refund:${MESSAGE_REF}:idem-0001`,
          );
          return true;
        } finally {
          expect(ledgerRequest).not.toHaveBeenCalled();
          await moduleRef.close();
        }
      },
    };
  }
  const moduleRef = await Test.createTestingModule({
    providers: [
      Reflector,
      FinanceCollectionCapabilityService,
      FinanceCollectionCapabilityGuard,
      FinanceAdjustmentsAdmissionGuard,
      CommDispatchCapabilityGuard,
      {
        provide: COMM_CAPABILITY_GRANTS,
        // OWNER-GRANT-001 still denies all in production. Inject only a scoped,
        // revocable test source here to exercise the real guard's positive path.
        useValue: defaultDispatchGrants
          ? new DenyAllCommCapabilityGrants()
          : {
              isGranted: (r: CommCapabilityRequest) => {
                s.dispatchRequests.push(r);
                return Promise.resolve(
                  r.capability === 'communication.dispatch' &&
                    r.resourceRef === AUDIENCE_REF &&
                    r.purpose === 'guardian_messaging' &&
                    r.channel === 'sms' &&
                    s.grants.some(
                      (g) =>
                        g.capability === r.capability &&
                        g.principal_id === r.actorId &&
                        g.tenant_id === r.tenantId &&
                        g.organization_id === r.organizationId &&
                        g.status === 'ACTIVE' &&
                        !s.revocations.some(
                          (revoked) =>
                            revoked.tenant_id === r.tenantId &&
                            revoked.grant_id === g.id,
                        ),
                    ),
                );
              },
            },
      },
      { provide: PrismaService, useValue: s.prisma },
    ],
  }).compile();
  if (row.guard === 'DISPATCH')
    return moduleRef.get(CommDispatchCapabilityGuard);
  return row.guard === 'COLLECTION'
    ? moduleRef.get(FinanceCollectionCapabilityGuard)
    : moduleRef.get(FinanceAdjustmentsAdmissionGuard);
}

/** 'ADMIT:<scope>' or the refusal as '<status>[ <code>]'. */
async function decide(
  guard: { canActivate: (c: ReturnType<typeof routeContext>) => unknown },
  row: Row,
  req: Req,
): Promise<string> {
  try {
    await guard.canActivate(routeContext(row.route, req));
  } catch (error) {
    if (error instanceof DomainException)
      return `${error.getStatus()} ${error.code}`;
    if (error instanceof HttpException) return `${error.getStatus()}`;
    throw error;
  }
  if (row.guard === 'DISPATCH') return 'ADMIT';
  const scope =
    row.guard === 'COLLECTION'
      ? (req.organizationScope?.organizationIds ?? [])
      : [req.financeAdjustmentsPrincipal?.organizationId];
  return `ADMIT:${scope.join(',')}`;
}

const refusal = (row: Row) =>
  row.guard === 'DISPATCH'
    ? DISPATCH_DENIED
    : row.guard === 'COLLECTION'
      ? '403'
      : ADJ_DENIED;

/** The four scenarios plus impersonation, through the real guard. */
async function matrix(row: Row): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const role = row.holder ?? SCHOOL_ROLES[0];
  const positive = store();
  grant(positive, TENANT_A, LEAF_A1, role);
  out.positive = await decide(await guardFor(row, positive), row, request(row));
  for (const [i, named] of SIBLING_NAMED.entries()) {
    out[`sibling${i}`] = await decide(
      await guardFor(row, positive),
      row,
      request(
        row,
        row.guard === 'DISPATCH' && 'body' in named
          ? {
              body: {
                message_ref: MESSAGE_REF,
                audience_ref: AUDIENCE_REF,
                ...(named.body as Rec),
              },
            }
          : named,
      ),
    );
  }
  if (row.guard === 'DISPATCH') {
    // Scope is derived from the stored audience even when a sibling is named.
    expect(positive.dispatchRequests).toEqual(
      Array.from({ length: 4 }, () => ({
        actorId: PRINCIPAL_A1,
        tenantId: TENANT_A,
        organizationId: LEAF_A1,
        capability: 'communication.dispatch',
        resourceRef: AUDIENCE_REF,
        purpose: 'guardian_messaging',
        channel: 'sms',
      })),
    );
    expect(await new DenyAllCommCapabilityGrants().isGranted()).toBe(false);
    expect(
      await decide(await guardFor(row, positive, true), row, request(row)),
    ).toBe(DISPATCH_DENIED);
  }
  const foreign = store();
  grant(foreign, TENANT_B, LEAF_A1, role);
  out.foreignTenant = await decide(
    await guardFor(row, foreign),
    row,
    request(row),
  );
  out.impersonated = await decide(
    await guardFor(row, positive),
    row,
    request(row, {
      user: {
        sub: PRINCIPAL_A1,
        tenant_id: TENANT_A,
        actorSub: ADMIN_A,
        impersonationSessionId: 'imp-1',
      },
    }),
  );
  const live = store();
  const id = grant(live, TENANT_A, LEAF_A1, role);
  const guard = await guardFor(row, live);
  out.beforeRevocation = await decide(guard, row, request(row));
  live.revocations.push({ tenant_id: TENANT_A, grant_id: id });
  out.afterRevocation = await decide(guard, row, request(row));
  return out;
}

/** Expected answers: admitted at A1 only when the capability is held. */
function expected(row: Row, admissionOpen: boolean): Record<string, string> {
  if (row.guard === 'ADJUSTMENTS' && !admissionOpen) {
    return Object.fromEntries(
      [
        'positive',
        'sibling0',
        'sibling1',
        'sibling2',
        'foreignTenant',
        'impersonated',
        'beforeRevocation',
        'afterRevocation',
      ].map((k) => [k, DISABLED]),
    );
  }
  if (row.holder === undefined) {
    return Object.fromEntries(
      [
        'positive',
        'sibling0',
        'sibling1',
        'sibling2',
        'foreignTenant',
        'impersonated',
        'beforeRevocation',
        'afterRevocation',
      ].map((k) => [k, refusal(row)]),
    );
  }
  const admit = row.guard === 'DISPATCH' ? 'ADMIT' : `ADMIT:${LEAF_A1}`;
  return {
    positive: admit,
    sibling0: admit,
    sibling1: admit,
    sibling2: admit,
    foreignTenant: refusal(row),
    impersonated: refusal(row),
    beforeRevocation: admit,
    afterRevocation: refusal(row),
  };
}

const ENV_KEYS = ['NODE_ENV', 'VERCEL', 'VERCEL_ENV'] as const;
const saved: Partial<Record<(typeof ENV_KEYS)[number], string>> = {};

let schedulerMatrix: Awaited<ReturnType<typeof createSchedulerAuthorityMatrix>>;
beforeAll(async () => {
  for (const k of ENV_KEYS) saved[k] = process.env[k];
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const compiled = compiledRoutesOf(loadAppModule({ fullSurface: true }));
  for (const e of RELEASE_CATALOGUE_ENTRIES) {
    const hits = compiled.filter((r) => r.binding === e.binding);
    if (hits.length !== 1)
      throw new Error(`${e.catalogue_operation_id}: ${hits.length} handlers`);
    compiledById.set(e.catalogue_operation_id, hits[0]);
  }
  schedulerMatrix = await createSchedulerAuthorityMatrix();
}, 300_000);

afterAll(async () => {
  if (schedulerMatrix) await schedulerMatrix.stop();
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

beforeEach(() => {
  process.env.NODE_ENV = 'production';
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
});

const CATALOGUE_IDS = RELEASE_CATALOGUE_ENTRIES.map(
  (e) => e.catalogue_operation_id,
);
const KIND_ROWS = (
  Object.entries(ROWS) as [GuardKind, readonly string[]][]
).flatMap(([kind, ids]) => ids.map((id) => [id, kind] as const));
const ROW_IDS = KIND_ROWS.map(([id]) => id);

describe('PREFLIGHT G3.3 enumeration (INV-TENANCY-099)', () => {
  it('G3.3 every catalogue entry has a row, named here when it has none', () => {
    const covered = new Set([...ROW_IDS, ...Object.keys(NOT_PROVEN)]);
    expect(CATALOGUE_IDS.filter((id) => !covered.has(id))).toEqual([]);
  });

  it('G3.3 every row names a catalogue entry, once', () => {
    const all = [...ROW_IDS, ...Object.keys(NOT_PROVEN)];
    const known = new Set(CATALOGUE_IDS);
    expect(all.filter((id) => !known.has(id))).toEqual([]);
    expect(all.filter((id, i) => all.indexOf(id) !== i)).toEqual([]);
  });

  it('G3.3 NOT_PROVEN holds no id outside the closed list', () => {
    expect(
      Object.keys(NOT_PROVEN).filter((id) => !NOT_PROVEN_CLOSED.includes(id)),
    ).toEqual([]);
  });

  it('G3.3 STEP_UP is exactly the catalogued routes that declare RecentReauthGuard', () => {
    const declared = CATALOGUE_IDS.filter((id) =>
      routeGuards(compiledById.get(id) as CompiledRoute).includes(
        RecentReauthGuard,
      ),
    );
    expect(declared.sort()).toEqual([...STEP_UP].sort());
  });

  it('G3.3 MFA_PROOF is exactly the catalogued routes that declare @RequireMfaProof', () => {
    const declared = CATALOGUE_IDS.filter((id) => {
      const route = compiledById.get(id) as CompiledRoute;
      return (
        reflector.getAllAndOverride<string>(MFA_PROOF_MODE_KEY, [
          route.handler,
          route.controller,
        ]) === 'required'
      );
    });
    expect(declared.sort()).toEqual([...MFA_PROOF].sort());
  });
});

describe('PREFLIGHT G3.3 NOT_PROVEN: no capability guard decides the operation', () => {
  it.each(Object.keys(NOT_PROVEN).map((id) => [id]))(
    'G3.3 %s: NOT_PROVEN at this layer, guard list pinned',
    (id) => {
      const route = compiledById.get(id);
      expect(route).toBeDefined();
      const names = routeGuards(route as CompiledRoute).map((g) =>
        typeof g === 'function' ? g.name : String(g),
      );
      expect(names).toEqual(NOT_PROVEN[id].guards);
    },
  );
});

async function proveByHarness(id: string, kind: HarnessKind): Promise<void> {
  const r = rowOf(id, kind);
  if (kind === 'SCHEDULER') {
    expect([id, await schedulerMatrix.run(r.route)]).toEqual([
      id,
      {
        positive: 'ADMIT',
        sibling: 'ADMIT',
        foreignTenant: '401',
        impersonated: '401',
        beforeRevocation: 'ADMIT',
        afterRevocation: DISABLED,
      },
    ]);
    return;
  }
  if (kind === 'SESSION' || kind === 'CONTROL' || kind === 'PROVISION') {
    expect([id, await controlAuthorityMatrix(r.route, kind)]).toEqual([
      id,
      {
        positive: 'ADMIT',
        sibling: 'ADMIT',
        foreignTenant: kind === 'SESSION' ? '401' : '403',
        impersonated: '401',
        beforeRevocation: 'ADMIT',
        afterRevocation: kind === 'SESSION' ? '401' : '403',
      },
    ]);
    return;
  }
  expect([id, await matrix(r)]).toEqual([id, expected(r, false)]);
  if (kind === 'ADJUSTMENTS') {
    const s = store();
    for (const role of SCHOOL_ROLES) grant(s, TENANT_A, LEAF_A1, role);
    expect([id, await decide(await guardFor(r, s), r, request(r))]).toEqual([
      id,
      DISABLED,
    ]);
    expect([id, s.reads.count]).toEqual([id, 0]);
    const open = jest
      .spyOn(
        financeAdjustmentsCatalogue,
        'isFinanceAdjustmentsOperationAdmitted',
      )
      .mockReturnValue(true);
    try {
      expect([id, await matrix(r)]).toEqual([id, expected(r, true)]);
      expect(open).toHaveBeenCalled();
    } finally {
      open.mockRestore();
    }
  }
}

function isProverKind(kind: GuardKind): kind is keyof typeof PROVERS {
  return kind in PROVERS;
}

describe('PREFLIGHT G3.3 per-operation authority scenarios through the real deciding guard', () => {
  it.each(KIND_ROWS.map(([id, kind]) => [id, kind]))(
    'G3.3 %s [%s]: authority scenarios through the real deciding class',
    async (id, kind) => {
      const route = compiledById.get(id);
      expect([id, route !== undefined]).toEqual([id, true]);
      if (isProverKind(kind)) {
        const result = await PROVERS[kind](route as CompiledRoute);
        expect([id, result.actual]).toEqual([id, result.expected]);
      } else {
        await proveByHarness(id, kind);
      }
      if (STEP_UP.includes(id)) {
        const stepUp = await proveStepUp(route as CompiledRoute);
        expect([id, stepUp.actual]).toEqual([id, stepUp.expected]);
      }
    },
    60_000,
  );
});
