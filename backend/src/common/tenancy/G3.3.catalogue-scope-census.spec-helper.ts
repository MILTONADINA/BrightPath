import { LmsGovernedRecordsReadsController } from '../../lms/governed-records/lms-governed-records-reads.controller';
import { LmsGovernedRecordsController } from '../../lms/governed-records/lms-governed-records.controller';
import { SecurityGuardRoundsController } from '../../security-ops/security-guard-rounds.controller';
import { SecurityRoundPickersController } from '../../security-ops/security-round-pickers.controller';
import { TvetCompetencyReadGuard } from '../../tvet/competency/tvet-competency-read.guard';
import { OptionsController } from '../../billing/options.controller';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { RecruitmentCapabilityGuard } from '../../recruitment/recruitment-capability.guard';
import { RecruitmentReadCapabilityGuard } from '../../recruitment/recruitment-read-capability.guard';
import { StoredSchoolCapabilityGuard } from '../../auth/role-grants/stored-school-capability.guard';
import { EmploymentCapabilityGuard } from '../../staff/employment-relationships-capability.guard';
import { SchoolCapabilityGuard } from '../../auth/role-grants/school-capability.guard';
import { RetainedReportDataGuard } from '../../sync/retained-report-data.guard';
import { FinanceStudentStatementGuard } from '../../finance/finance-student-statement.guard';
import { SCHOOL_GRANT_DOOR_KEY } from '../../auth/role-grants/school-grant-door.helper';
import { ROLES_KEY } from '../../auth/roles.decorator';
import { RolesGuard } from '../../auth/roles.guard';
import { RoleGrantsController } from '../../auth/role-grants/role-grants.controller';
import { ApproverNominationsController } from '../../approver-grants/approver-nominations.controller';
import { SchoolCapabilityReadsController } from '../../school-capability-grants/school-capability-reads.controller';
import {
  GuardianAccessPausedController,
  GuardianReviewController,
} from '../../identity/guardian-review.controller';
import { ApproverPathSchoolGuard } from '../../approver-grants/approver-path-school.guard';
import { HiringAdministratorGuard } from '../../staff/hire/hire-existing-member.authority';
import { CohortSectionLinkController } from '../../enrolment-read/cohort-section-link.controller';
import { SchoolCapabilityGrantsController } from '../../school-capability-grants/school-capability-grants.controller';
import { FinanceCollectionCapabilityGuard } from '../../finance-collection/finance-collection-capability.guard';
import { RestrictedFundStepUpGuard } from '../../finance/restricted-fund-access.helper';
import { ContributionLinkGrantGuard } from '../../alumni/alumni-finance-link-access.guard';
import { FinanceAdjustmentsAdmissionGuard } from '../../finance-adjustments/finance-adjustments-admission.guard';
import { LocalePolicyCapabilityGuard } from '../../locale-policy/locale-policy-capability.guard';
import { TimetableCapabilityGuard } from '../../timetable/timetable-capability.guard';
import { AcademicPublicationReadsController } from '../../academic-publication/academic-publication-reads.controller';
import { CommModerationCasesController } from '../../communication/moderation/comm-moderation-cases.controller';
import { CommModerationDecisionsController } from '../../communication/moderation/comm-moderation-decisions.controller';
import { CommModerationController } from '../../communication/moderation/comm-moderation.controller';
import { CommModerationRemedyTargetsController } from '../../communication/moderation/comm-moderation-remedy-targets.controller';
import { FinanceRefundsController } from '../../finance/finance-refunds.controller';
import { CommDispatchCapabilityGuard } from '../../communication/outbox/comm-dispatch-capability.guard';
import { AssetJourneyAlertsController } from '../../assets/journeys/asj-alerts.controller';
import { AssetJourneyAdmissionGuard } from '../../assets/journeys/asj-admission.guard';
import { AssetStockLedgerController } from '../../assets/asset-stock-ledger.controller';
import { AcademicProgrammeController } from '../../institution-rules/academic-programme.controller';
import { InstitutionRulesCapabilityGuard } from '../../institution-rules/institution-rules-capability.guard';
import { ParticipationDefinitionController } from '../../analytics/participation-definition.controller';
import { EvidenceCriteriaPublicationController } from '../../admissions-publication-http/evidence-criteria-publication.controller';
import { OfferTermsPublicationController } from '../../admissions-publication-http/offer-terms-publication.controller';
import { ExpiryPolicyPublicationController } from '../../admissions-publication-http/expiry-policy-publication.controller';
import { CapacityPublicationController } from '../../admissions-publication-http/capacity-publication.controller';
import { BoardingDietLimitsController } from '../../boarding/boarding-diet-limits.controller';
import { TvetAssessorQualificationController } from '../../tvet/tvet-assessor-qualification.controller';
import { TvetPlacementRecordController } from '../../tvet/tvet-placement-record.controller';
import { AlumniDirectoryDisclosurePolicyController } from '../../alumni/governed-policies/directory-disclosure-policy.controller';
import { AlumniCostApprovalController } from '../../alumni/governed-policies/cost-approval.controller';
import { AlumniWirePrerequisitesController } from '../../alumni-outcomes/alumni-wire-prerequisites.controller';
import { ProgressionPoliciesController } from '../../learner-membership/progression-policies.controller';
import { ProgressionPolicyReferencesController } from '../../learner-membership/progression-policy-references.controller';
import { BoardingPlacementAssignmentsController } from '../../boarding/boarding-placement-assignments.controller';
import { BoardingWelfareAssignmentsController } from '../../boarding/boarding-welfare-assignments.controller';
import { HrStaffAssignmentsController } from '../../staff/hr-staff-assignments.controller';
import {
  routeGuards,
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';
import { CountryProfilesController } from '../../settings/country-profiles.controller';
import { SecurityOperationsCapabilityGuard } from '../../security-ops/security-operations-capability.guard';
import { SecurityRoundAssignmentsController } from '../../security-ops/security-round-assignments.controller';
import { ReportCardDeliveryDraftController } from '../../record-boundaries/report-cards/report-card-delivery-draft.controller';
import { ReportCardDeliveryObservationController } from '../../record-boundaries/report-cards/report-card-delivery-observation.controller';
import { ReportCardDeliveryPolicyController } from '../../record-boundaries/report-cards/report-card-delivery-policy.controller';
import { DepartmentMembershipController } from '../../departments/school-records/department-membership.controller';
import { SubjectAssignmentController } from '../../hod/subject-assignments/subject-assignment.controller';
import { MilestoneDefinitionController } from '../../institution/services/milestone-definitions/milestone-definition.controller';
import { LmsAccessGuard } from '../../lms/access-grants/access-guard';
// J158/J159 school rule decisions: no accepted review on file
// supervisor ruling 2026-12-23, owner confirms before main
import { RegistrationRulesGuard } from '../../university/registration-rules/registration-rules.guard';
import { LmsGovernanceGuard } from '../../lms/governance/lms-governance.guard';
import { LearnerRecordController } from '../../students/learner-records/learner-record.controller';
import { UniversityCourseCatalogueGuard } from '../../university/university-course-catalogue.guard';
import { OwnerContractController } from '../../platform/owner-contract.controller';
import { UniversityResearchSupervisorController } from '../../university/university-research-supervisor.controller';
import { UniversityResearchExaminerController } from '../../university/university-research-examiner.controller';
import { UniversityResearchResultController } from '../../university/university-research-result.controller';
import { UniversityResearchActReadsController } from '../../university/university-research-act-reads.controller';
import { UniversityResearchEthicsController } from '../../university/university-research-ethics.controller';
import { UniversityResearchGrantsController } from '../../university/university-research-grants.controller';
import { UniversityResearchEthicsReadsController } from '../../university/university-research-ethics-reads.controller';
import { UniversityResearchGrantReadsController } from '../../university/university-research-grant-reads.controller';

const COUNTRY_PROFILE_SCHOOL_READS: readonly string[] = [
  'getSelection',
  'validateContact',
];

/** The G3.3 census measurer, shared by the spec and scripts/census-pins.mjs. */
export interface CatalogueScopeCensus {
  readonly cataloguedTenantRoutes: number;
  readonly deciderCounts: Readonly<Record<string, number>>;
}

/** Which guard decides each catalogued tenant route's authority (pinned). */
type Decider =
  | 'StoredSchoolCapabilityGuard'
  | 'RetainedReportDataGuard'
  | 'SchoolCapabilityGuard'
  // Feature 17: the school's stored grant for the employment record routes.
  | 'EmploymentCapabilityGuard'
  | 'ModerationCaseSchoolAuthority' // service: stored grant at the case's school (FR-024.b)
  | 'StoredSchoolCapabilityGuard'
  // RolesGuard's grant door, then the stored recruitment grant source.
  | 'RecruitmentCapabilityGuard'
  // Named stored grant; the guard sets the school scope the service queries.
  // no accepted review on file;
  // supervisor ruling 2026-12-23, owner confirms before main.
  | 'StoredSchoolCapabilityGuard'
  // RolesGuard with no role declared: only its school-grant door admits.
  | 'SchoolGrantDoor'
  | 'TvetCompetencyReadGuard'
  // J145/J146: the school-named approver of the family at the acting school,
  // asked again by the service after the school grant lock.
  // Review file: no accepted review on file.
  // supervisor ruling 2026-12-23, owner confirms before main
  | 'LmsAccessGuard'
  // J143/J144/J190: live capability and live second factor of the named school,
  // read again by the service after the school grant lock.
  // Review file: merge-receipts/verifier-codex-old-governance-land.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  | 'LmsGovernanceGuard'
  // The method guard asks the stored named grant at the route's own school.
  | 'StoredSchoolCapabilityGuard'
  // Reads of the caller's own school selection: the service resolves the school
  // from current role and grant rows before any read (feature 11, P5-44).
  | 'CountryProfileSchoolResolution'
  // J158/J159 school rules: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  | 'RegistrationRulesGuard'
  | 'FinanceCollectionCapabilityGuard'
  | 'FinanceAdjustmentsAdmissionGuard'
  // J175: the stored fund grants at the named school (schoolsHolding).
  | 'RestrictedFundStepUpGuard'
  // J175: the stored link grant at the contribution's school.
  | 'ContributionLinkGrantGuard'
  | 'LocalePolicyCapabilityGuard'
  // Versioned timetable (G2.1 slice B): the per-route grant proofs live in the timetable specs.
  | 'TimetableCapabilityGuard'
  // In-handler current-grant reads (no route-level capability guard):
  | 'RoleGrantsController' // grantor authority read by the issue/revoke helpers
  | 'AcademicHandlerAdmission' // admitAcademicOperation: schoolCapabilityGrants
  | 'AssetJourneyHandlerAdmission' // admission guard, then service's current admin role scope
  | 'AssetCapabilityHandler' // resolveAssetCapability: school-scoped role rows for one named capability
  | 'LegacyRefundDelegation' // LEGACY_REFUND_CAPABILITY grant-store source
  // Wave c1: no route capability grant; a school-named approver grant decides,
  // asked inside the handler's own service (feature 30 FR-025, FR-026).
  // reviewProducerRequest -> requireProducerApprover, on the writing tx:
  | 'TvetProducerNamedApprover'
  // requireIndependentApprover, then appendReceipt asks again on the writing tx:
  | 'AlumniPolicyNamedApprover'
  // publishWirePrerequisite -> assertNamedApprover, on the held guard tx:
  | 'WirePrerequisiteNamedApprover'
  // Path school guard, then the service's live school_administrator grant at
  // that school (assertNominationReader, nominationAuthority).
  | 'NominationIssuerAuthority'
  // Roles only resolve the school; the service asks the school-named approver
  // for that school in the writing transaction (feature-30 FR-022, FR-026).
  | 'AssignmentNamedApprover'
  // The school administrator's live role grant at the path school (D17-HIRE-001).
  // The two hire routes (feature 17 D17-HIRE, PENDING REGISTRATION BM-070).
  // Ledger BM-070. Review file: merge-receipts/verifier-projection-follow-ups-645b28868a.json
  // supervisor ruling 2026-12-23, owner confirms before main
  | 'HiringAdministratorGuard'
  | 'GuardianReviewAuthority'
  | 'SelfRead'
  | 'SectionLinkServiceAuthority'
  // Governed LMS records (feature 67 FR-013, feature 69 FR-002.a): the named
  // capability or the school-named approver, asked inside the service.
  // Review file: no accepted review on file.
  // supervisor ruling 2026-12-23, owner confirms before main
  | 'LmsGovernedRecordsAuthority'
  // Path school guard, then the live school_administrator grant at that school
  // re-read inside the grant transaction (capabilityIssuer).
  | 'CapabilityIssuerAuthority'
  | 'CommDispatchCapabilityGuard' // exact per-request source, denies all until admitted
  | 'InstitutionRulesCapabilityGuard' // live capability grant; leaf checked by rulesContextOf
  | 'NamedApproverOnWrite' // publish asks the school-named approver on its own transaction
  | 'ParticipationDefinitionApprover' // lifecycle service assertApprover in all four methods
  | 'ProgressionPolicyHandlerAdmission'
  | 'SchoolRecordPortAuthority' // in-handler drafting source or school-named approver (wave a1 records)
  // J081 own-record option routes (ledger BM-242): no grant; the service
  // admits only the learner record linked to the caller's own profile.
  | 'LinkedLearnerHandler'
  // The three guardian diet-limit routes (feature-06 FR-014):
  | 'GuardianLinkHandler' // findCurrentDietLimitGuardian in all three methods
  // Wiring wave b. Grant proofs live in the named feature specs.
  // Capability guard; the two writes also ask the school appointment authority.
  | 'SecurityOperationsCapabilityGuard'
  // In-handler: the school-named round approver (security.round_assignments).
  | 'SecurityRoundApproverHandler'
  // Sign-in only; the service admits by the stored security.round.record grant.
  // b0101 facilities. Review file: no accepted review on file.
  // supervisor ruling 2026-12-23, owner confirms before main
  | 'SecurityRoundSchoolGrant'
  // RolesGuard over record-boundary roles (no role holds them today), then the
  // one-school scope and, to publish or observe, the school-named approver.
  | 'ReportCardDeliveryRolesGuard'
  // requireNamedApprover / the publisher's naming grant, in all three methods:
  | 'AdmissionsNamedApproverHandler'
  // Feature 88 FR-025: only the stored named course grant, read on every call.
  | 'UniversityCourseCatalogueGuard'
  // In-handler: AuthoritySourceResolver with tenant.lifecycle.read (feature 36
  // J108), the current tenant owner of the session's tenant after step-up.
  | 'OwnerContractAuthorityResolver'
  // Feature 30 FR-102, feature 77 FR-035 to FR-037 (PENDING REGISTRATION,
  // ledger BM-306). Review file: merge-receipts/verifier-b0101-research-ethics.json
  // supervisor ruling 2026-12-23, owner confirms before main
  // In-service: the school's named holder of the research capability.
  | 'ResearchNamedHolder';

const REPORT_CARD_DELIVERY_CONTROLLERS: readonly CompiledRoute['controller'][] =
  [
    ReportCardDeliveryDraftController,
    ReportCardDeliveryObservationController,
    ReportCardDeliveryPolicyController,
  ];

const ASSIGNMENT_CONTROLLERS: readonly unknown[] = [
  BoardingWelfareAssignmentsController,
  BoardingPlacementAssignmentsController,
  HrStaffAssignmentsController,
];

const ADMISSIONS_POLICY_CONTROLLERS: readonly unknown[] = [
  EvidenceCriteriaPublicationController,
  OfferTermsPublicationController,
  ExpiryPolicyPublicationController,
  CapacityPublicationController,
];
const SCHOOL_RECORD_CONTROLLERS: readonly unknown[] = [
  DepartmentMembershipController,
  SubjectAssignmentController,
  MilestoneDefinitionController,
  LearnerRecordController,
];
/**
 * Matched on the handler, not the controller: another resource route on the
 * same controller stays undecided until its own decider is named here.
 */
const NAMED_APPROVER_HANDLERS: ReadonlyArray<
  readonly [{ prototype: object }, string, Decider]
> = [
  [TvetAssessorQualificationController, 'review', 'TvetProducerNamedApprover'],
  [TvetPlacementRecordController, 'review', 'TvetProducerNamedApprover'],
  [
    AlumniDirectoryDisclosurePolicyController,
    'publish',
    'AlumniPolicyNamedApprover',
  ],
  [AlumniCostApprovalController, 'approve', 'AlumniPolicyNamedApprover'],
  [
    AlumniWirePrerequisitesController,
    'publish',
    'WirePrerequisiteNamedApprover',
  ],
  [OptionsController, 'mine', 'LinkedLearnerHandler'],
  [OptionsController, 'propose', 'LinkedLearnerHandler'],
  // Feature 30 FR-102, feature 77 FR-035 to FR-037 (PENDING REGISTRATION,
  // ledger BM-306). Review file: merge-receipts/verifier-b0101-research-ethics.json
  // supervisor ruling 2026-12-23, owner confirms before main
  [UniversityResearchEthicsController, 'recordApproval', 'ResearchNamedHolder'],
  [UniversityResearchEthicsController, 'revokeApproval', 'ResearchNamedHolder'],
  [UniversityResearchGrantsController, 'createGrant', 'ResearchNamedHolder'],
  [UniversityResearchGrantsController, 'revokeGrant', 'ResearchNamedHolder'],
  [UniversityResearchEthicsReadsController, 'requests', 'ResearchNamedHolder'],
  [UniversityResearchEthicsReadsController, 'approvals', 'ResearchNamedHolder'],
  [UniversityResearchGrantReadsController, 'projects', 'ResearchNamedHolder'],
  [UniversityResearchGrantReadsController, 'grants', 'ResearchNamedHolder'],
  [UniversityResearchGrantReadsController, 'recipients', 'ResearchNamedHolder'],
  // Feature 77 FR-039, FR-040 (PENDING REGISTRATION, ledger BM-402). No
  // accepted review on file.
  [UniversityResearchSupervisorController, 'assign', 'ResearchNamedHolder'],
  [UniversityResearchExaminerController, 'appoint', 'ResearchNamedHolder'],
  [UniversityResearchResultController, 'issue', 'ResearchNamedHolder'],
  [UniversityResearchActReadsController, 'projects', 'ResearchNamedHolder'],
  [UniversityResearchActReadsController, 'people', 'ResearchNamedHolder'],
  [UniversityResearchActReadsController, 'records', 'ResearchNamedHolder'],
];

function namedApproverDeciderOf(r: CompiledRoute): Decider | undefined {
  return NAMED_APPROVER_HANDLERS.find(
    ([controller, method]) =>
      r.controller === controller &&
      r.handler === Reflect.get(controller.prototype, method),
  )?.[2];
}
const MODERATION_CONTROLLERS: readonly unknown[] = [
  CommModerationController,
  CommModerationCasesController,
  CommModerationDecisionsController,
  CommModerationRemedyTargetsController,
];
export function deciderOf(r: CompiledRoute): Decider | 'NONE' {
  const guards = routeGuards(r);
  if (guards.includes(StoredSchoolCapabilityGuard)) {
    if (guards.includes(RetainedReportDataGuard))
      return 'RetainedReportDataGuard';
    return 'StoredSchoolCapabilityGuard';
  }
  // The statement guard is SchoolCapabilityGuard with the finance refusal shape.
  if (
    guards.includes(SchoolCapabilityGuard) ||
    guards.includes(FinanceStudentStatementGuard)
  )
    return 'SchoolCapabilityGuard';
  if (
    guards.includes(RecruitmentCapabilityGuard) ||
    guards.includes(RecruitmentReadCapabilityGuard)
  )
    return 'RecruitmentCapabilityGuard';
  if (guards.includes(EmploymentCapabilityGuard))
    return 'EmploymentCapabilityGuard';
  if (
    guards.includes(RolesGuard) &&
    Reflect.getMetadata(SCHOOL_GRANT_DOOR_KEY, r.handler) &&
    !Reflect.getMetadata(ROLES_KEY, r.handler) &&
    !Reflect.getMetadata(ROLES_KEY, r.controller)
  )
    return 'SchoolGrantDoor';
  if (guards.includes(TvetCompetencyReadGuard))
    return 'TvetCompetencyReadGuard';
  if (guards.includes(LmsAccessGuard)) return 'LmsAccessGuard';
  if (guards.includes(RegistrationRulesGuard)) return 'RegistrationRulesGuard';
  if (guards.includes(LmsGovernanceGuard)) return 'LmsGovernanceGuard';
  if (guards.includes(FinanceCollectionCapabilityGuard))
    return 'FinanceCollectionCapabilityGuard';
  if (guards.includes(FinanceAdjustmentsAdmissionGuard))
    return 'FinanceAdjustmentsAdmissionGuard';
  if (guards.includes(RestrictedFundStepUpGuard))
    return 'RestrictedFundStepUpGuard';
  if (guards.includes(ContributionLinkGrantGuard))
    return 'ContributionLinkGrantGuard';
  if (guards.includes(LocalePolicyCapabilityGuard))
    return 'LocalePolicyCapabilityGuard';
  if (guards.includes(TimetableCapabilityGuard))
    return 'TimetableCapabilityGuard';
  if (r.controller === RoleGrantsController) return 'RoleGrantsController';
  // FR-024.b: the school is the case's, so no guard can name it before the row
  // is read; fr-024b-case-school.spec proves the refusals on the real chain.
  if (MODERATION_CONTROLLERS.includes(r.controller))
    return 'ModerationCaseSchoolAuthority';
  if (
    r.controller === ApproverNominationsController &&
    guards.includes(ApproverPathSchoolGuard)
  )
    return 'NominationIssuerAuthority';
  // Feature 21 P3-34: the service asks the named guardian reviewer and the
  // stored staff membership; the paused read is the caller's own.
  if (
    r.controller === GuardianReviewController &&
    guards.includes(ApproverPathSchoolGuard)
  )
    return 'GuardianReviewAuthority';
  if (r.controller === GuardianAccessPausedController) return 'SelfRead';
  // FR-013: the service asks the named approver (publish) or the current
  // grant (list) for the path school.
  if (
    r.controller === CohortSectionLinkController &&
    guards.includes(ApproverPathSchoolGuard)
  )
    return 'SectionLinkServiceAuthority';
  if (ASSIGNMENT_CONTROLLERS.includes(r.controller))
    return 'AssignmentNamedApprover';
  // Review file: no accepted review on file.
  // supervisor ruling 2026-12-23, owner confirms before main
  if (
    r.controller === LmsGovernedRecordsController ||
    r.controller === LmsGovernedRecordsReadsController
  )
    return 'LmsGovernedRecordsAuthority';
  if (
    r.controller === SchoolCapabilityGrantsController &&
    guards.includes(ApproverPathSchoolGuard)
  )
    return 'CapabilityIssuerAuthority';
  if (r.controller === AcademicPublicationReadsController)
    return 'AcademicHandlerAdmission';
  if (
    r.controller === AssetJourneyAlertsController &&
    guards.includes(AssetJourneyAdmissionGuard)
  )
    return 'AssetJourneyHandlerAdmission';
  if (r.controller === AssetStockLedgerController)
    return 'AssetCapabilityHandler';
  if (r.controller === FinanceRefundsController)
    return 'LegacyRefundDelegation';
  if (guards.includes(CommDispatchCapabilityGuard))
    return 'CommDispatchCapabilityGuard';
  // The three lists of the named grant screen (FR-095 to FR-097).
  if (
    r.controller === SchoolCapabilityReadsController &&
    guards.includes(ApproverPathSchoolGuard)
  )
    return 'CapabilityIssuerAuthority';
  if (guards.includes(HiringAdministratorGuard))
    return 'HiringAdministratorGuard';
  // Reason: any route of this controller behind the path school guard counts as
  // decided by the capability issuer; today all three go through admit, which
  // asks assertCapabilityReader on the canonical school id. A new catalogued
  // route still needs its own driven row. Member named grant reads
  // (4c4af65916). Ledger BM-172.
  // Review file: merge-receipts/verifier-integration4-744e86ccf6.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  if (
    r.controller === SchoolCapabilityReadsController &&
    guards.includes(ApproverPathSchoolGuard)
  )
    return 'CapabilityIssuerAuthority';
  if (guards.includes(InstitutionRulesCapabilityGuard))
    return 'InstitutionRulesCapabilityGuard';
  if (r.handler === AcademicProgrammeController.prototype.publish)
    return 'NamedApproverOnWrite';
  if (r.controller === ParticipationDefinitionController)
    return 'ParticipationDefinitionApprover';
  if (
    r.controller === ProgressionPoliciesController ||
    r.controller === ProgressionPolicyReferencesController
  )
    return 'ProgressionPolicyHandlerAdmission';
  if (SCHOOL_RECORD_CONTROLLERS.includes(r.controller))
    return 'SchoolRecordPortAuthority';
  if (ADMISSIONS_POLICY_CONTROLLERS.includes(r.controller))
    return 'AdmissionsNamedApproverHandler';
  if (r.controller === BoardingDietLimitsController)
    return 'GuardianLinkHandler';
  if (guards.includes(SecurityOperationsCapabilityGuard))
    return 'SecurityOperationsCapabilityGuard';
  if (r.controller === SecurityGuardRoundsController)
    return 'SecurityRoundSchoolGrant';
  if (
    r.controller === SecurityRoundAssignmentsController ||
    r.controller === SecurityRoundPickersController
  )
    return 'SecurityRoundApproverHandler';
  if (
    REPORT_CARD_DELIVERY_CONTROLLERS.includes(r.controller) &&
    guards.includes(RolesGuard)
  )
    return 'ReportCardDeliveryRolesGuard';
  if (guards.includes(UniversityCourseCatalogueGuard))
    return 'UniversityCourseCatalogueGuard';
  if (r.handler === OwnerContractController.prototype.read)
    return 'OwnerContractAuthorityResolver';
  // Feature 49 evidence routes: the stored school capability guard, driven by
  // G3.3.alumni-evidence-rows.spec-helper.ts. Ledger BM-242.
  // supervisor ruling 2026-12-23, owner confirms before main
  if (guards.includes(StoredSchoolCapabilityGuard))
    return 'StoredSchoolCapabilityGuard';
  if (guards.includes(StoredSchoolCapabilityGuard))
    return 'StoredSchoolCapabilityGuard';
  if (
    r.controller === CountryProfilesController &&
    COUNTRY_PROFILE_SCHOOL_READS.includes(r.handler.name)
  )
    return 'CountryProfileSchoolResolution';
  return namedApproverDeciderOf(r) ?? 'NONE';
}

/** The one compiled handler of each BUSINESS_HTTP TENANT_SCHOOL_RESOURCE entry. */
export function cataloguedTenantRoutesOf(
  compiled: readonly CompiledRoute[],
): CompiledRoute[] {
  return RELEASE_CATALOGUE_ENTRIES.filter(
    (e) =>
      e.operation_class === 'BUSINESS_HTTP' &&
      e.scope_kind === 'TENANT_SCHOOL_RESOURCE',
  ).map((e) => {
    const hits = compiled.filter((r) => r.binding === e.binding);
    if (hits.length !== 1)
      throw new Error(`${e.binding}: ${hits.length} compiled handlers`);
    return hits[0];
  });
}

export function measureCatalogueScopeCensus(
  routes: readonly CompiledRoute[],
): CatalogueScopeCensus {
  const counts: Record<string, number> = {};
  for (const r of routes) {
    const d = deciderOf(r);
    counts[d] = (counts[d] ?? 0) + 1;
  }
  return { cataloguedTenantRoutes: routes.length, deciderCounts: counts };
}
