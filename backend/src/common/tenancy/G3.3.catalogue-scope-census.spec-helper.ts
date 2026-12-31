import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { SchoolCapabilityGuard } from '../../auth/role-grants/school-capability.guard';
import { SCHOOL_GRANT_DOOR_KEY } from '../../auth/role-grants/school-grant-door.helper';
import { ROLES_KEY } from '../../auth/roles.decorator';
import { RolesGuard } from '../../auth/roles.guard';
import { RoleGrantsController } from '../../auth/role-grants/role-grants.controller';
import { ApproverNominationsController } from '../../approver-grants/approver-nominations.controller';
import { SchoolCapabilityReadsController } from '../../school-capability-grants/school-capability-reads.controller';
import { ApproverPathSchoolGuard } from '../../approver-grants/approver-path-school.guard';
import { HiringAdministratorGuard } from '../../staff/hire/hire-existing-member.authority';
import { CohortSectionLinkController } from '../../enrolment-read/cohort-section-link.controller';
import { SchoolCapabilityGrantsController } from '../../school-capability-grants/school-capability-grants.controller';
import { FinanceCollectionCapabilityGuard } from '../../finance-collection/finance-collection-capability.guard';
import { FinanceAdjustmentsAdmissionGuard } from '../../finance-adjustments/finance-adjustments-admission.guard';
import { LocalePolicyCapabilityGuard } from '../../locale-policy/locale-policy-capability.guard';
import { TimetableCapabilityGuard } from '../../timetable/timetable-capability.guard';
import { AcademicPublicationReadsController } from '../../academic-publication/academic-publication-reads.controller';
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
import { UniversityResearchProposalVersionController } from '../../university/university-research-proposal-version.controller';
import { UniversityResearchReviewController } from '../../university/university-research-review.controller';
import { UniversityResearchProgressController } from '../../university/university-research-progress.controller';
import { UniversityResearchCalendarController } from '../../university/university-research-calendar.controller';
import { UniversityResearchEthicsController } from '../../university/university-research-ethics.controller';
import { UniversityResearchSupervisorController } from '../../university/university-research-supervisor.controller';
import { UniversityResearchSupervisionReadController } from '../../university/university-research-supervision-read.controller';
import { UniversityResearchResultController } from '../../university/university-research-result.controller';
import { UniversityResearchExaminerController } from '../../university/university-research-examiner.controller';
import { UniversityResearchReviewReceiptController } from '../../university/university-research-review-receipt.controller';
import { UniversityResearchDefenceController } from '../../university/university-research-defence.controller';
import { UniversityResearchGrantsController } from '../../university/university-research-grants.controller';
import { BoardingPlacementAssignmentsController } from '../../boarding/boarding-placement-assignments.controller';
import { BoardingWelfareAssignmentsController } from '../../boarding/boarding-welfare-assignments.controller';
import { HrStaffAssignmentsController } from '../../staff/hr-staff-assignments.controller';
import {
  routeGuards,
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';
import { SecurityOperationsCapabilityGuard } from '../../security-ops/security-operations-capability.guard';
import { SecurityRoundAssignmentsController } from '../../security-ops/security-round-assignments.controller';
import { ReportCardDeliveryDraftController } from '../../record-boundaries/report-cards/report-card-delivery-draft.controller';
import { ReportCardDeliveryObservationController } from '../../record-boundaries/report-cards/report-card-delivery-observation.controller';
import { ReportCardDeliveryPolicyController } from '../../record-boundaries/report-cards/report-card-delivery-policy.controller';
import { DepartmentMembershipController } from '../../departments/school-records/department-membership.controller';
import { SubjectAssignmentController } from '../../hod/subject-assignments/subject-assignment.controller';
import { MilestoneDefinitionController } from '../../institution/services/milestone-definitions/milestone-definition.controller';
import { LearnerRecordController } from '../../students/learner-records/learner-record.controller';

/** The G3.3 census measurer, shared by the spec and scripts/census-pins.mjs. */
export interface CatalogueScopeCensus {
  readonly cataloguedTenantRoutes: number;
  readonly deciderCounts: Readonly<Record<string, number>>;
}

/** Which guard decides each catalogued tenant route's authority (pinned). */
type Decider =
  | 'SchoolCapabilityGuard'
  // RolesGuard with no role declared: only its school-grant door admits.
  | 'SchoolGrantDoor'
  | 'FinanceCollectionCapabilityGuard'
  | 'FinanceAdjustmentsAdmissionGuard'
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
  | 'SectionLinkServiceAuthority'
  // Path school guard, then the live school_administrator grant at that school
  // re-read inside the grant transaction (capabilityIssuer).
  | 'CapabilityIssuerAuthority'
  | 'CommDispatchCapabilityGuard' // exact per-request source, denies all until admitted
  | 'InstitutionRulesCapabilityGuard' // live capability grant; leaf checked by rulesContextOf
  | 'NamedApproverOnWrite' // publish asks the school-named approver on its own transaction
  | 'ParticipationDefinitionApprover' // lifecycle service assertApprover in all four methods
  | 'ProgressionPolicyHandlerAdmission'
  // The service asks the research capability before the act (feature 30 FR-058).
  | 'ResearchCapabilityService'
  // The school is the caller's own (role list or recorded relationship), asked
  // by the handler's project read; no compiled capability guard.
  | 'ResearchProjectScopeHandler'
  | 'SchoolRecordPortAuthority' // in-handler drafting source or school-named approver (wave a1 records)
  // The three guardian diet-limit routes (feature-06 FR-014):
  | 'GuardianLinkHandler' // findCurrentDietLimitGuardian in all three methods
  // Wiring wave b. Grant proofs live in the named feature specs.
  // Capability guard; the two writes also ask the school appointment authority.
  | 'SecurityOperationsCapabilityGuard'
  // In-handler: the school-named round approver (security.round_assignments).
  | 'SecurityRoundApproverHandler'
  // RolesGuard over record-boundary roles (no role holds them today), then the
  // one-school scope and, to publish or observe, the school-named approver.
  | 'ReportCardDeliveryRolesGuard'
  // requireNamedApprover / the publisher's naming grant, in all three methods:
  | 'AdmissionsNamedApproverHandler';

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
];

/** Matched on the handler: the same controllers hold relationship routes. */
const RESEARCH_HANDLERS: ReadonlyArray<
  readonly [{ prototype: object }, string]
> = [
  [UniversityResearchEthicsController, 'recordApproval'],
  [UniversityResearchEthicsController, 'revokeApproval'],
  [UniversityResearchSupervisorController, 'assign'],
  [UniversityResearchSupervisionReadController, 'capacity'],
  [UniversityResearchResultController, 'issue'],
  [UniversityResearchExaminerController, 'appoint'],
  [UniversityResearchReviewReceiptController, 'record'],
  [UniversityResearchReviewReceiptController, 'state'],
  [UniversityResearchDefenceController, 'recordDefence'],
  [UniversityResearchGrantsController, 'createGrant'],
  [UniversityResearchGrantsController, 'revokeGrant'],
];

const RESEARCH_PROJECT_HANDLERS: typeof RESEARCH_HANDLERS = [
  [UniversityResearchProposalVersionController, 'getVersion'],
  [UniversityResearchProposalVersionController, 'listVersions'],
  [UniversityResearchSupervisionReadController, 'assigned'],
  [UniversityResearchReviewController, 'createReview'],
  [UniversityResearchReviewController, 'feedback'],
  [UniversityResearchProgressController, 'createCheckIn'],
  [UniversityResearchCalendarController, 'deadlineState'],
  [UniversityResearchDefenceController, 'issueDecision'],
];

function namedApproverDeciderOf(r: CompiledRoute): Decider | undefined {
  return NAMED_APPROVER_HANDLERS.find(
    ([controller, method]) =>
      r.controller === controller &&
      r.handler === Reflect.get(controller.prototype, method),
  )?.[2];
}
export function deciderOf(r: CompiledRoute): Decider | 'NONE' {
  const guards = routeGuards(r);
  if (guards.includes(SchoolCapabilityGuard)) return 'SchoolCapabilityGuard';
  if (
    guards.includes(RolesGuard) &&
    Reflect.getMetadata(SCHOOL_GRANT_DOOR_KEY, r.handler) &&
    !Reflect.getMetadata(ROLES_KEY, r.handler) &&
    !Reflect.getMetadata(ROLES_KEY, r.controller)
  )
    return 'SchoolGrantDoor';
  if (guards.includes(FinanceCollectionCapabilityGuard))
    return 'FinanceCollectionCapabilityGuard';
  if (guards.includes(FinanceAdjustmentsAdmissionGuard))
    return 'FinanceAdjustmentsAdmissionGuard';
  if (guards.includes(LocalePolicyCapabilityGuard))
    return 'LocalePolicyCapabilityGuard';
  if (guards.includes(TimetableCapabilityGuard))
    return 'TimetableCapabilityGuard';
  if (r.controller === RoleGrantsController) return 'RoleGrantsController';
  if (
    r.controller === ApproverNominationsController &&
    guards.includes(ApproverPathSchoolGuard)
  )
    return 'NominationIssuerAuthority';
  // FR-013: the service asks the named approver (publish) or the current
  // grant (list) for the path school.
  if (
    r.controller === CohortSectionLinkController &&
    guards.includes(ApproverPathSchoolGuard)
  )
    return 'SectionLinkServiceAuthority';
  if (ASSIGNMENT_CONTROLLERS.includes(r.controller))
    return 'AssignmentNamedApprover';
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
  if (r.controller === ProgressionPoliciesController)
    return 'ProgressionPolicyHandlerAdmission';
  if (SCHOOL_RECORD_CONTROLLERS.includes(r.controller))
    return 'SchoolRecordPortAuthority';
  if (
    RESEARCH_HANDLERS.some(
      ([controller, method]) =>
        r.controller === controller &&
        r.handler === Reflect.get(controller.prototype, method),
    )
  )
    return 'ResearchCapabilityService';
  if (
    RESEARCH_PROJECT_HANDLERS.some(
      ([controller, method]) =>
        r.controller === controller &&
        r.handler === Reflect.get(controller.prototype, method),
    )
  )
    return 'ResearchProjectScopeHandler';
  if (ADMISSIONS_POLICY_CONTROLLERS.includes(r.controller))
    return 'AdmissionsNamedApproverHandler';
  if (r.controller === BoardingDietLimitsController)
    return 'GuardianLinkHandler';
  if (guards.includes(SecurityOperationsCapabilityGuard))
    return 'SecurityOperationsCapabilityGuard';
  if (r.controller === SecurityRoundAssignmentsController)
    return 'SecurityRoundApproverHandler';
  if (
    REPORT_CARD_DELIVERY_CONTROLLERS.includes(r.controller) &&
    guards.includes(RolesGuard)
  )
    return 'ReportCardDeliveryRolesGuard';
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
