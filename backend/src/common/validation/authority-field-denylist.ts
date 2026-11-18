/**
 * Feature 53 FR-004: the closed, versioned list of field names a caller may
 * never supply as authority. The server derives these from the authenticated
 * principal (ADR-005, ADR-006). A DTO may declare one of them only through an
 * explicit, reviewed exception in AUTHORITY_FIELD_DECLARATION_EXCEPTIONS; an
 * undeclared occurrence is rejected as VALIDATION.FIELD.AUTHORITY_REJECTED
 * even when its value equals the caller's own (equal value is no exemption).
 *
 * Bump AUTHORITY_FIELD_DENYLIST_VERSION whenever the list changes.
 */
export const AUTHORITY_FIELD_DENYLIST_VERSION = 1;

export const AUTHORITY_FIELD_DENYLIST = [
  'tenant_id',
  'school_id',
  'organization_id',
  'role',
  'roles',
  'permissions',
  'is_admin',
  'created_by',
  'effect_id',
] as const;

export type AuthorityFieldName = (typeof AUTHORITY_FIELD_DENYLIST)[number];

/** snake/camel/case-insensitive key: `tenantId`, `Tenant_ID` and `tenant_id` match. */
function canonicalFieldKey(name: string): string {
  return name.replace(/[_-]/g, '').toLowerCase();
}

const DENYLIST_KEYS: ReadonlySet<string> = new Set(
  AUTHORITY_FIELD_DENYLIST.map(canonicalFieldKey),
);

export function isAuthorityFieldName(name: string): boolean {
  return DENYLIST_KEYS.has(canonicalFieldKey(name));
}

/**
 * How a declared authority input is admitted. Each class names the check that
 * binds the caller-supplied value to the principal's own scope; a declaration
 * never widens authority, it only documents why the field may appear.
 */
export type AuthorityFieldDeclarationClass =
  /** Admin control-plane grant target; the role/school ceiling guards it. */
  | 'ADMIN_GRANT_TARGET'
  /** Development-only self-service, refused outside dev/test runtimes. */
  | 'DEV_ONLY_SELF_SERVICE'
  /** Legacy client echo of the caller tenant; compared to the principal. */
  | 'LEGACY_PRINCIPAL_ECHO'
  /** Field of a route that is disabled server-side (always refused). */
  | 'DISABLED_ROUTE_LEGACY';

export interface AuthorityFieldDeclaration {
  readonly declarationClass: AuthorityFieldDeclarationClass;
  /** Where the value is checked against the authenticated principal. */
  readonly check: string;
}

/**
 * Feature 53 FR-004: the closed, reviewed set of DTO properties that may carry
 * an authority-named field, keyed exactly like the DTO scan
 * (`<path under src>::<Class>.<property>`). Adding an entry is a reviewed
 * contract change; an entry whose property no longer exists fails
 * api-dto-errors-fr-004.spec.ts so this list can only stay truthful.
 */
export const AUTHORITY_FIELD_DECLARATION_EXCEPTIONS: Readonly<
  Record<string, AuthorityFieldDeclaration>
> = {
  'auth/role-grants/dto/role-grants.dto.ts::RoleGrantIssueDto.role': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'role-grant-rules.helper.ts grantorAuthorized (closed ROLE_GRANTORS: only the operator grants school_administrator; platform_operator never issued)',
  },
  'auth/role-grants/dto/role-grants.dto.ts::RoleGrantIssueDto.organization_id': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      "role-grant-rules.helper.ts grantorAuthorized (live administrator grant at exactly this leaf) + assertLeafSchool",
  },
  'auth/role-grants/dto/role-grants.dto.ts::RoleGrantIssueDto.tenant_id': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'role-grant-rules.helper.ts grantorAuthorized (honoured only with a live PLATFORM operator grant; an administrator must equal the JWT tenant)',
  },
  'auth/role-grants/dto/role-grants.dto.ts::RoleGrantRevokeDto.tenant_id': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'role-grant-revoke.helper.ts authorize (grant read with this tenant predicate; an administrator must equal the JWT tenant, else operator only)',
  },
  'auth/dto/role-context.dto.ts::CreateRoleContextDto.role': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'role-grant-scope.helper.ts assertActorCanMutateRoleInOrganization (grant ceiling in the resolved school)',
  },
  'auth/dto/role-context.dto.ts::CreateRoleContextDto.organization_id': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      "role-grant-scope.helper.ts resolveGrantOrganizationId (must be one of the actor's own schools)",
  },
  'auth/dto/role-context.dto.ts::UpdateRoleContextDto.role': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'role-mutation-policy.ts resolveRoleReplacement (grant and revoke ceilings on the row school)',
  },
  'auth/dto/auth.dto.ts::DevAssignRoleDto.role': {
    declarationClass: 'DEV_ONLY_SELF_SERVICE',
    check:
      'auth-dev.controller.ts isExplicitDevelopmentOrTest + normalizeRole + platform/vendor denylist; tenant from the JWT',
  },
  'auth/dto/auth.dto.ts::ValidateUsernameDto.tenantId': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'auth-username-scope.helper.ts assertDeclaredTenantMatchesPrincipal (403 unless equal to the JWT tenant)',
  },
  'auth/dto/auth.dto.ts::LookupEmailByUsernameDto.tenantId': {
    declarationClass: 'DISABLED_ROUTE_LEGACY',
    check:
      'auth-username.controller.ts lookupEmailByUsername always answers 410; the value is never read',
  },
  'auth/dto/principal-capabilities.dto.ts::PrincipalCapabilitiesIssueGrantDto.organization_id': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'principal-capabilities.service.ts issueIn assertWithinCeiling (delegable set is the actor grant ceiling at this leaf; tenant comes from the principal)',
  },
  'auth/dto/principal-capabilities.dto.ts::PrincipalCapabilitiesDelegableQueryDto.organization_id': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'principal-capabilities.guard.ts evaluatePrincipalAuthority (organizationId from the query must be a leaf the actor may read)',
  },
  'auth/dto/principal-capabilities.dto.ts::PrincipalCapabilitiesGrantListQueryDto.organization_id': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'principal-capabilities.guard.ts evaluatePrincipalAuthority (organizationId from the query must be a leaf the actor may read)',
  },
  'auth/dto/principal-capabilities.dto.ts::PrincipalCapabilitiesPermissionCheckDto.organization_id': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'principal-capabilities.guard.ts evaluatePrincipalAuthority (organizationId from the body is the leaf under check, not the caller tenant)',
  },
  'auth/dto/principal-capabilities.dto.ts::PrincipalCapabilitiesComposeCustomRoleDto.organization_id': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'principal-capabilities.guard.ts evaluatePrincipalAuthority (custom role composition is refused outside the actor grant ceiling at this leaf)',
  },
  'auth/dto/principal-capabilities.dto.ts::PrincipalCapabilitiesExitFenceDto.organization_id': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'principal-capabilities.guard.ts evaluatePrincipalAuthority (exit fence leaf must be a school the actor administers)',
  },
  'auth/dto/principal-capabilities.dto.ts::PrincipalCapabilitiesExitListQueryDto.organization_id': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'principal-capabilities.guard.ts evaluatePrincipalAuthority (exit list is scoped to a leaf the actor may read)',
  },
  'auth/dto/principal-capabilities.dto.ts::PrincipalCapabilitiesOrganizationQueryDto.organization_id': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'principal-capabilities.guard.ts evaluatePrincipalAuthority (organization query leaf must be inside the actor grant ceiling)',
  },
  'academic/dto/academic-assessment-assignments.dto.ts::AcademicStructureAssignmentListQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'academic/dto/academic-assessment-assignments.dto.ts AcademicStructureAssignmentListQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'admissions/dto/admissions-lead-staff.dto.ts::AdmissionsLeadConvertDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'admissions/dto/admissions-lead-staff.dto.ts AdmissionsLeadConvertDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'admissions/dto/admissions-lead-staff.dto.ts::AdmissionsLeadFollowUpDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'admissions/dto/admissions-lead-staff.dto.ts AdmissionsLeadFollowUpDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'admissions/dto/admissions-lead-staff.dto.ts::AdmissionsLeadListQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'admissions/dto/admissions-lead-staff.dto.ts AdmissionsLeadListQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'admissions/dto/appeal.dto.ts::FileAppealDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'admissions/dto/appeal.dto.ts FileAppealDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'admissions/dto/appeal.dto.ts::ResolveAppealDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'admissions/dto/appeal.dto.ts ResolveAppealDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'admissions/dto/correct-application.dto.ts::CorrectApplicationDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'admissions/dto/correct-application.dto.ts CorrectApplicationDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'admissions/dto/evidence-item.dto.ts::AdmissionsEvidenceIntentDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'admissions/dto/evidence-item.dto.ts AdmissionsEvidenceIntentDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'admissions/dto/issue-offer.dto.ts::IssueOfferDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'admissions/dto/issue-offer.dto.ts IssueOfferDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'admissions/dto/list-applications.query.dto.ts::AdmissionsApplicationScopeQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'admissions/dto/list-applications.query.dto.ts AdmissionsApplicationScopeQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'admissions/dto/list-applications.query.dto.ts::AdmissionsLeadFollowUpHistoryQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'admissions/dto/list-applications.query.dto.ts AdmissionsLeadFollowUpHistoryQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'admissions/dto/list-applications.query.dto.ts::AdmissionsListApplicationsQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'admissions/dto/list-applications.query.dto.ts AdmissionsListApplicationsQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'admissions/dto/record-decision.dto.ts::RecordDecisionDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'admissions/dto/record-decision.dto.ts RecordDecisionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'admissions/dto/record-review.dto.ts::RecordReviewDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'admissions/dto/record-review.dto.ts RecordReviewDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'admissions/dto/request-evidence.dto.ts::RequestEvidenceDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'admissions/dto/request-evidence.dto.ts RequestEvidenceDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'admissions/dto/reserve-capacity.dto.ts::ReserveCapacityDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'admissions/dto/reserve-capacity.dto.ts ReserveCapacityDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'admissions/dto/respond-offer.dto.ts::AdmissionsRespondOfferDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'admissions/dto/respond-offer.dto.ts AdmissionsRespondOfferDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'admissions/dto/withdraw-application.dto.ts::AdmissionsWithdrawApplicationDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'admissions/dto/withdraw-application.dto.ts AdmissionsWithdrawApplicationDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni-outcomes/dto/alumni-outcomes-employment.dto.ts::AlumniOutcomesEmploymentQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni-outcomes/dto/alumni-outcomes-employment.dto.ts AlumniOutcomesEmploymentQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni-outcomes/dto/alumni-outcomes-employment.dto.ts::AlumniOutcomesFreezeCohortDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni-outcomes/dto/alumni-outcomes-employment.dto.ts AlumniOutcomesFreezeCohortDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni-outcomes/dto/alumni-outcomes-geography.dto.ts::AlumniOutcomesApproveChapterDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni-outcomes/dto/alumni-outcomes-geography.dto.ts AlumniOutcomesApproveChapterDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni-outcomes/dto/alumni-outcomes-geography.dto.ts::AlumniOutcomesChapterListQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni-outcomes/dto/alumni-outcomes-geography.dto.ts AlumniOutcomesChapterListQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni-outcomes/dto/alumni-outcomes-geography.dto.ts::AlumniOutcomesCreateChapterDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni-outcomes/dto/alumni-outcomes-geography.dto.ts AlumniOutcomesCreateChapterDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni-outcomes/dto/alumni-outcomes-geography.dto.ts::AlumniOutcomesGeographyQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni-outcomes/dto/alumni-outcomes-geography.dto.ts AlumniOutcomesGeographyQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni-outcomes/dto/alumni-outcomes-metric.dto.ts::AlumniOutcomesActivateMetricDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni-outcomes/dto/alumni-outcomes-metric.dto.ts AlumniOutcomesActivateMetricDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni-outcomes/dto/alumni-outcomes-metric.dto.ts::AlumniOutcomesKillSwitchDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni-outcomes/dto/alumni-outcomes-metric.dto.ts AlumniOutcomesKillSwitchDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni-outcomes/dto/alumni-outcomes-metric.dto.ts::AlumniOutcomesScopeQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni-outcomes/dto/alumni-outcomes-metric.dto.ts AlumniOutcomesScopeQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni-outcomes/dto/alumni-outcomes-metric.dto.ts::AlumniOutcomesWithdrawMetricDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni-outcomes/dto/alumni-outcomes-metric.dto.ts AlumniOutcomesWithdrawMetricDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni-outcomes/dto/alumni-outcomes-regulator.dto.ts::AlumniOutcomesRegulatorCorrectionDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni-outcomes/dto/alumni-outcomes-regulator.dto.ts AlumniOutcomesRegulatorCorrectionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni-outcomes/dto/alumni-outcomes-regulator.dto.ts::AlumniOutcomesRegulatorSubmissionDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni-outcomes/dto/alumni-outcomes-regulator.dto.ts AlumniOutcomesRegulatorSubmissionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni-outcomes/dto/alumni-outcomes-wire.dto.ts::AlumniOutcomesInitiateWireDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni-outcomes/dto/alumni-outcomes-wire.dto.ts AlumniOutcomesInitiateWireDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni-outcomes/dto/alumni-outcomes-wire.dto.ts::AlumniOutcomesWireReconcileQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni-outcomes/dto/alumni-outcomes-wire.dto.ts AlumniOutcomesWireReconcileQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni/dto/alumni-event-model.dto.ts::AlumniEventCreateDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni/dto/alumni-event-model.dto.ts AlumniEventCreateDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni/dto/alumni-event-model.dto.ts::AlumniEventLocationValidateDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni/dto/alumni-event-model.dto.ts AlumniEventLocationValidateDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni/dto/alumni-event-model.dto.ts::AlumniEventPolicyCreateDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni/dto/alumni-event-model.dto.ts AlumniEventPolicyCreateDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni/dto/alumni-event-operations.dto.ts::AlumniEventOpsIntentDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni/dto/alumni-event-operations.dto.ts AlumniEventOpsIntentDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni/dto/alumni-job-moderation-queue.dto.ts::AlumniJobModerationPageQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni/dto/alumni-job-moderation-queue.dto.ts AlumniJobModerationPageQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni/dto/alumni-jobs-community.dto.ts::AlumniCommunityLinkPublishDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni/dto/alumni-jobs-community.dto.ts AlumniCommunityLinkPublishDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni/dto/alumni-jobs-community.dto.ts::AlumniJobsCreatePostingDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni/dto/alumni-jobs-community.dto.ts AlumniJobsCreatePostingDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni/dto/alumni-jobs-community.dto.ts::AlumniNewsletterComposeDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni/dto/alumni-jobs-community.dto.ts AlumniNewsletterComposeDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni/dto/alumni-onboarding-events-contribution.dto.ts::AlumniOnboardFieldPublicationDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni/dto/alumni-onboarding-events-contribution.dto.ts AlumniOnboardFieldPublicationDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni/dto/alumni-onboarding-events-contribution.dto.ts::AlumniOnboardIssueInvitationDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni/dto/alumni-onboarding-events-contribution.dto.ts AlumniOnboardIssueInvitationDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'alumni/dto/alumni-service-contribution.dto.ts::AlumniServiceContributionIntentDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'alumni/dto/alumni-service-contribution.dto.ts AlumniServiceContributionIntentDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'analytics/dto/support-cue.dto.ts::SupportCueQueueQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'analytics/dto/support-cue.dto.ts SupportCueQueueQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'assessments/dto/lms-quiz-journey.dto.ts::LmsQuizJourneyAnswerDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'assessments/dto/lms-quiz-journey.dto.ts LmsQuizJourneyAnswerDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'assessments/dto/lms-quiz-journey.dto.ts::LmsQuizJourneyExtensionDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'assessments/dto/lms-quiz-journey.dto.ts LmsQuizJourneyExtensionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'assessments/dto/lms-quiz-journey.dto.ts::LmsQuizJourneyPublishDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'assessments/dto/lms-quiz-journey.dto.ts LmsQuizJourneyPublishDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'assessments/dto/lms-quiz-journey.dto.ts::LmsQuizJourneyReconcileDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'assessments/dto/lms-quiz-journey.dto.ts LmsQuizJourneyReconcileDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'assessments/dto/lms-quiz-journey.dto.ts::LmsQuizJourneyScopeQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'assessments/dto/lms-quiz-journey.dto.ts LmsQuizJourneyScopeQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'assessments/dto/lms-quiz-journey.dto.ts::LmsQuizJourneyStartDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'assessments/dto/lms-quiz-journey.dto.ts LmsQuizJourneyStartDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'assessments/dto/lms-quiz-journey.dto.ts::LmsQuizJourneySubmitDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'assessments/dto/lms-quiz-journey.dto.ts LmsQuizJourneySubmitDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'assets/dto/asset-accounting-policy-versions.dto.ts::AssetAccountingPolicyVersionDto.organizationId': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'assets/dto/asset-accounting-policy-versions.dto.ts AssetAccountingPolicyVersionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'assets/dto/asset-policy-versions.dto.ts::AssetApprovalDeclarationDto.organizationId': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'assets/dto/asset-policy-versions.dto.ts AssetApprovalDeclarationDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'assets/dto/asset-policy-versions.dto.ts::AssetPolicyListQueryDto.organizationId': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'assets/dto/asset-policy-versions.dto.ts AssetPolicyListQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'assets/dto/asset-policy-versions.dto.ts::AssetPolicyVersionDto.organizationId': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'assets/dto/asset-policy-versions.dto.ts AssetPolicyVersionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'assets/dto/asset-stock-model.dto.ts::AssetStockModelRegisterQueryDto.organizationId': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'assets/dto/asset-stock-model.dto.ts AssetStockModelRegisterQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'assets/dto/assets.dto.ts::CreateInventoryItemDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'assets/dto/assets.dto.ts CreateInventoryItemDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'assets/journeys/dto/asj-common.dto.ts::AssetJourneyIntentDto.organizationId': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'assets/journeys/dto/asj-common.dto.ts AssetJourneyIntentDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'assets/journeys/dto/asj-common.dto.ts::AssetJourneyPageQueryDto.organizationId': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'assets/journeys/dto/asj-common.dto.ts AssetJourneyPageQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'assets/journeys/dto/asj-custody.dto.ts::AssetJourneyHandoverDto.organizationId': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'assets/journeys/dto/asj-custody.dto.ts AssetJourneyHandoverDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'assets/journeys/dto/asj-scan.dto.ts::AssetJourneyScanBatchDto.organizationId': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'assets/journeys/dto/asj-scan.dto.ts AssetJourneyScanBatchDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'audit/dto/security-audit.dto.ts::SecurityAuditApproveGrantDto.tenant_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'audit/dto/security-audit.dto.ts SecurityAuditApproveGrantDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'audit/dto/security-audit.dto.ts::SecurityAuditCreateExportDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'audit/dto/security-audit.dto.ts SecurityAuditCreateExportDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'audit/dto/security-audit.dto.ts::SecurityAuditRequestGrantDto.tenant_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'audit/dto/security-audit.dto.ts SecurityAuditRequestGrantDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'audit/dto/security-audit.dto.ts::SecurityAuditTenantQueryDto.tenant_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'audit/dto/security-audit.dto.ts SecurityAuditTenantQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'audit/integrity/dto/durable-process-audit-query.dto.ts::DurableProcessAuditEventsQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'audit/integrity/dto/durable-process-audit-query.dto.ts DurableProcessAuditEventsQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'audit/integrity/dto/durable-process-audit-query.dto.ts::DurableProcessAuditEventsQueryDto.tenant_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'audit/integrity/dto/durable-process-audit-query.dto.ts DurableProcessAuditEventsQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'audit/integrity/dto/durable-process-audit-query.dto.ts::DurableProcessAuditIntegrityQueryDto.tenant_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'audit/integrity/dto/durable-process-audit-query.dto.ts DurableProcessAuditIntegrityQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'auth-ceremonies/dto/auth-ceremonies-application.dto.ts::AuthCeremoniesSubmitApplicationDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'auth-ceremonies/dto/auth-ceremonies-application.dto.ts AuthCeremoniesSubmitApplicationDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'boarding/dto/boarding-leave-policy.dto.ts::ConfigureLeavePolicyDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'boarding/dto/boarding-leave-policy.dto.ts ConfigureLeavePolicyDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'boarding/dto/boarding.dto.ts::ConfigurePlacementPolicyDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'boarding/dto/boarding.dto.ts ConfigurePlacementPolicyDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'clinical-encounters/dto/publish-consent-policy.dto.ts::PublishConsentPolicyDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'clinical-encounters/dto/publish-consent-policy.dto.ts PublishConsentPolicyDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'communication/dto/comm-emergency.dto.ts::CommEmergencyScopedStepDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'communication/dto/comm-emergency.dto.ts CommEmergencyScopedStepDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'communication/dto/comm-outbox.dto.ts::CommDispatchStateQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'communication/dto/comm-outbox.dto.ts CommDispatchStateQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'communication/dto/comm-outbox.dto.ts::CommOutboxEnqueueDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'communication/dto/comm-outbox.dto.ts CommOutboxEnqueueDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'communication/dto/comm-outbox.dto.ts::CommOutboxListQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'communication/dto/comm-outbox.dto.ts CommOutboxListQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'communication/dto/communication-preview-check.dto.ts::CreatePreviewCheckDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'communication/dto/communication-preview-check.dto.ts CreatePreviewCheckDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'consents/dto/consent-scope.dto.ts::ConsentScopeGrantDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'consents/dto/consent-scope.dto.ts ConsentScopeGrantDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'counseling/dto/policy.dto.ts::CounselingCreatePolicyDraftDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'counseling/dto/policy.dto.ts CounselingCreatePolicyDraftDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'disciplinary/dto/conduct-appeal.dto.ts::CreateConductPolicyVersionDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'disciplinary/dto/conduct-appeal.dto.ts CreateConductPolicyVersionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'disciplinary/dto/conduct-conflict-check.dto.ts::RecordConflictCheckDto.role': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'disciplinary/dto/conduct-conflict-check.dto.ts RecordConflictCheckDto: the named role is the grant target, checked against the actor ceiling before the write',
  },
  'disciplinary/dto/conduct-retention.dto.ts::AggregateQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'disciplinary/dto/conduct-retention.dto.ts AggregateQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'disciplinary/dto/conduct-retention.dto.ts::ExecuteRetentionPlanDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'disciplinary/dto/conduct-retention.dto.ts ExecuteRetentionPlanDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'domain-persistence/dto/domain-persistence-config.dto.ts::DomainPersistencePutTenantConfigDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'domain-persistence/dto/domain-persistence-config.dto.ts DomainPersistencePutTenantConfigDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'domain-persistence/dto/domain-persistence-config.dto.ts::DomainPersistenceSchoolCalendarQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'domain-persistence/dto/domain-persistence-config.dto.ts DomainPersistenceSchoolCalendarQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'enrollments/learner-batch/dto/learner-batch-create.dto.ts::Feature96LearnerBatchCreateDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'enrollments/learner-batch/dto/learner-batch-create.dto.ts Feature96LearnerBatchCreateDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'export/dto/api-cohort-export.dto.ts::CohortExportRequestDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'export/dto/api-cohort-export.dto.ts CohortExportRequestDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'files/dto/api-file-issuance.dto.ts::FileIssuanceSchoolScopeDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'files/dto/api-file-issuance.dto.ts FileIssuanceSchoolScopeDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'files/dto/upload-url.dto.ts::RequestUploadUrlDto.organizationId': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'files/dto/upload-url.dto.ts RequestUploadUrlDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'finance-collection/due-policy/finance-due-policy.dto.ts::FinanceDuePolicyCurrentQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'finance-collection/due-policy/finance-due-policy.dto.ts FinanceDuePolicyCurrentQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'finance-collection/due-policy/finance-due-policy.dto.ts::FinanceDuePolicyRecordDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'finance-collection/due-policy/finance-due-policy.dto.ts FinanceDuePolicyRecordDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'finance-collection/fee-policy/finance-fee-item.dto.ts::FinanceFeeItemCreateDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'finance-collection/fee-policy/finance-fee-item.dto.ts FinanceFeeItemCreateDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'finance-collection/fee-policy/finance-fee-item.dto.ts::FinanceFeeItemListQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'finance-collection/fee-policy/finance-fee-item.dto.ts FinanceFeeItemListQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'finance-collection/fee-policy/finance-fee-item.dto.ts::FinanceFeeItemSupersedeDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'finance-collection/fee-policy/finance-fee-item.dto.ts FinanceFeeItemSupersedeDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'finance-collection/ledger/dto/ledger-read-model.dto.ts::FinanceLedgerReconciliationQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'finance-collection/ledger/dto/ledger-read-model.dto.ts FinanceLedgerReconciliationQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'finance/dto/provider-money-messages-identity.dto.ts::ProviderOperationBaseDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'finance/dto/provider-money-messages-identity.dto.ts ProviderOperationBaseDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'finance/dto/provider-money-messages-identity.dto.ts::ProviderOperationListQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'finance/dto/provider-money-messages-identity.dto.ts ProviderOperationListQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'finance/dto/restricted-fund-allocation.dto.ts::RestrictedFundAllocationCorrectionDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'finance/dto/restricted-fund-allocation.dto.ts RestrictedFundAllocationCorrectionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'finance/dto/restricted-fund-allocation.dto.ts::RestrictedFundAllocationCreateDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'finance/dto/restricted-fund-allocation.dto.ts RestrictedFundAllocationCreateDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'identity/dto/identity-account.dto.ts::IdentityContextSelectDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'identity/dto/identity-account.dto.ts IdentityContextSelectDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'identity/dto/identity-invitation.dto.ts::IdentityInvitationIssueDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'identity/dto/identity-invitation.dto.ts IdentityInvitationIssueDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'institution-model/dto/institution-model.dto.ts::SchoolScopedDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'institution-model/dto/institution-model.dto.ts SchoolScopedDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'institution-rules/dto/institution-rules-common.dto.ts::InstitutionRulesLeafDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'institution-rules/dto/institution-rules-common.dto.ts InstitutionRulesLeafDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'integrations/dto/lms-video-provider.dto.ts::LmsVideoProviderProfileQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'integrations/dto/lms-video-provider.dto.ts LmsVideoProviderProfileQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'integrations/dto/webhook-subscription.dto.ts::WebhookScopeQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'integrations/dto/webhook-subscription.dto.ts WebhookScopeQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'integrations/integrations-capability-status.helper.ts::ProviderCustodyReconciliationParamDto.tenantId': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'integrations/integrations-capability-status.helper.ts ProviderCustodyReconciliationParamDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'it-support/devices/dto/ict-devices.dto.ts::IctDeviceRegisterDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'it-support/devices/dto/ict-devices.dto.ts IctDeviceRegisterDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'it-support/services/ict-services.dto.ts::IctServiceCreateDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'it-support/services/ict-services.dto.ts IctServiceCreateDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'library/dto/library-allocation-reservation.dto.ts::LibraryReservationPolicyPublishDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'library/dto/library-allocation-reservation.dto.ts LibraryReservationPolicyPublishDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'library/dto/library-copy.dto.ts::RegisterLibraryCopyDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'library/dto/library-copy.dto.ts RegisterLibraryCopyDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'library/dto/library-fine-appeal.dto.ts::PublishFinePolicyDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'library/dto/library-fine-appeal.dto.ts PublishFinePolicyDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'library/dto/library-licence.dto.ts::RegisterLibraryLicenceDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'library/dto/library-licence.dto.ts RegisterLibraryLicenceDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'library/dto/library-title.dto.ts::CreateLibraryTitleDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'library/dto/library-title.dto.ts CreateLibraryTitleDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'lms/dto/lms-content.dto.ts::LmsContentPolicyQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'lms/dto/lms-content.dto.ts LmsContentPolicyQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'lms/dto/lms-content.dto.ts::LmsContentPolicySignDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'lms/dto/lms-content.dto.ts LmsContentPolicySignDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'lms/dto/lms-discussion-unlocking.dto.ts::LmsUnlockingGraphDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'lms/dto/lms-discussion-unlocking.dto.ts LmsUnlockingGraphDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'lms/dto/lms-discussion-unlocking.dto.ts::LmsUnlockingOverrideDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'lms/dto/lms-discussion-unlocking.dto.ts LmsUnlockingOverrideDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'lms/dto/lms-discussion-unlocking.dto.ts::LmsUnlockingStateQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'lms/dto/lms-discussion-unlocking.dto.ts LmsUnlockingStateQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'lms/dto/lms-offline-content.dto.ts::LmsOfflinePrintDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'lms/dto/lms-offline-content.dto.ts LmsOfflinePrintDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'lms/dto/lms-offline-content.dto.ts::LmsOfflineSchoolQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'lms/dto/lms-offline-content.dto.ts LmsOfflineSchoolQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'lms/dto/lms-offline-experience.dto.ts::LmsOfflinePreloadAuthorizeDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'lms/dto/lms-offline-experience.dto.ts LmsOfflinePreloadAuthorizeDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'lms/dto/lms-offline-manifest.dto.ts::LmsOfflineManifestQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'lms/dto/lms-offline-manifest.dto.ts LmsOfflineManifestQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'lms/dto/lms-unlocking-read.dto.ts::LmsUnlockingOverrideHistoryQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'lms/dto/lms-unlocking-read.dto.ts LmsUnlockingOverrideHistoryQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'lms/dto/lms-unlocking-read.dto.ts::LmsUnlockingPrerequisitesQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'lms/dto/lms-unlocking-read.dto.ts LmsUnlockingPrerequisitesQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'lms/video-participation/lms-video-participation.dto.ts::LmsVideoParticipationQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'lms/video-participation/lms-video-participation.dto.ts LmsVideoParticipationQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'locale-policy/dto/locale-policy-common.dto.ts::LocalePolicyListQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'locale-policy/dto/locale-policy-common.dto.ts LocalePolicyListQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'locale-policy/dto/locale-policy-common.dto.ts::LocalePolicySchoolQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'locale-policy/dto/locale-policy-common.dto.ts LocalePolicySchoolQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'locale-policy/dto/locale-policy-level-structure.dto.ts::LocalePolicyCreateLevelStructureDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'locale-policy/dto/locale-policy-level-structure.dto.ts LocalePolicyCreateLevelStructureDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'locale-policy/dto/locale-policy-rights.dto.ts::LocalePolicyOpenRightsCaseDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'locale-policy/dto/locale-policy-rights.dto.ts LocalePolicyOpenRightsCaseDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'locale-policy/dto/locale-policy-subject.dto.ts::LocalePolicyCreateSubjectDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'locale-policy/dto/locale-policy-subject.dto.ts LocalePolicyCreateSubjectDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'maintenance/dto/maintenance.dto.ts::CreateMaintenanceRequestDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'maintenance/dto/maintenance.dto.ts CreateMaintenanceRequestDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'offline/offline-lms-gate.helper.ts::LmsOfflinePackDownloadDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'offline/offline-lms-gate.helper.ts LmsOfflinePackDownloadDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'offline/offline-lms-gate.helper.ts::LmsOfflinePackListQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'offline/offline-lms-gate.helper.ts LmsOfflinePackListQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'organization/dto/organization-authority.dto.ts::InstitutionModelLeafPageQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'organization/dto/organization-authority.dto.ts InstitutionModelLeafPageQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'organization/dto/organization-authority.dto.ts::InstitutionModelLeafScopedDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'organization/dto/organization-authority.dto.ts InstitutionModelLeafScopedDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'organization/dto/organization-authority.dto.ts::InstitutionModelOptionalLeafPageQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'organization/dto/organization-authority.dto.ts InstitutionModelOptionalLeafPageQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'privacy-rights/dto/privacy-restriction.dto.ts::PrivacyApplyRestrictionDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'privacy-rights/dto/privacy-restriction.dto.ts PrivacyApplyRestrictionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'privacy-rights/dto/privacy-rights-case.dto.ts::PrivacyOpenRightsCaseDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'privacy-rights/dto/privacy-rights-case.dto.ts PrivacyOpenRightsCaseDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'queues/dto/provider-webhook-delivery.dto.ts::WebhookDeliveryHistoryQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'queues/dto/provider-webhook-delivery.dto.ts WebhookDeliveryHistoryQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'queues/dto/provider-webhook-delivery.dto.ts::WebhookReplayDeliveriesDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'queues/dto/provider-webhook-delivery.dto.ts WebhookReplayDeliveriesDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'record-boundaries/messages/dto/record-boundaries-messages-send.dto.ts::RecordBoundariesMessageDirectSendDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'record-boundaries/messages/dto/record-boundaries-messages-send.dto.ts RecordBoundariesMessageDirectSendDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'record-boundaries/transfers/dto/transfer-request.dto.ts::RecordBoundariesTransferCreateRequestDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'record-boundaries/transfers/dto/transfer-request.dto.ts RecordBoundariesTransferCreateRequestDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'recruitment/recruitment-policy.dto.ts::CreateRecruitmentPolicyDraftDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'recruitment/recruitment-policy.dto.ts CreateRecruitmentPolicyDraftDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'recruitment/recruitment-policy.dto.ts::ListRecruitmentPoliciesQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'recruitment/recruitment-policy.dto.ts ListRecruitmentPoliciesQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'recruitment/recruitment-requisition.dto.ts::CreateRecruitmentRequisitionDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'recruitment/recruitment-requisition.dto.ts CreateRecruitmentRequisitionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'security-ops/dto/security-operations.dto.ts::SecurityOpsIncidentActorDto.role': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'security-ops/dto/security-operations.dto.ts SecurityOpsIncidentActorDto: the named role is the grant target, checked against the actor ceiling before the write',
  },
  'settings/dto/locale-policy.dto.ts::LocalePolicyViewQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'settings/dto/locale-policy.dto.ts LocalePolicyViewQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'staff/dto/employment-case-role.dto.ts::EmploymentCaseRoleAssignDto.role': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'staff/dto/employment-case-role.dto.ts EmploymentCaseRoleAssignDto: the named role is the grant target, checked against the actor ceiling before the write',
  },
  'staff/dto/employment-policy.dto.ts::CreateEmploymentPolicyDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'staff/dto/employment-policy.dto.ts CreateEmploymentPolicyDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'staff/dto/employment-relationships.dto.ts::EmploymentRelationshipsCreateDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'staff/dto/employment-relationships.dto.ts EmploymentRelationshipsCreateDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'staff/dto/employment-relationships.dto.ts::EmploymentRelationshipsLinkageDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'staff/dto/employment-relationships.dto.ts EmploymentRelationshipsLinkageDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'staff/dto/employment-relationships.dto.ts::EmploymentRelationshipsLinkageReviewQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'staff/dto/employment-relationships.dto.ts EmploymentRelationshipsLinkageReviewQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'staff/dto/payroll-runs-read.dto.ts::PayrollRunListQueryDto.organizationId': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'staff/dto/payroll-runs-read.dto.ts PayrollRunListQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'staff/dto/payroll.dto.ts::PayrollRunCreateDto.organizationId': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'staff/dto/payroll.dto.ts PayrollRunCreateDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'staff/work-leave/dto/work-leave-assessment.dto.ts::WorkLeavePublishCriteriaDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'staff/work-leave/dto/work-leave-assessment.dto.ts WorkLeavePublishCriteriaDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'staff/work-leave/dto/work-leave-leave.dto.ts::WorkLeavePublishLeavePolicyDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'staff/work-leave/dto/work-leave-leave.dto.ts WorkLeavePublishLeavePolicyDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'subscriptions/lifecycle/dto/saas-lifecycle.dto.ts::SaasLifecycleReconcileDto.effect_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'subscriptions/lifecycle/dto/saas-lifecycle.dto.ts SaasLifecycleReconcileDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'sync/dto/native-offline-journeys.dto.ts::NativeOfflineJourneysIntentScopeQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'sync/dto/native-offline-journeys.dto.ts NativeOfflineJourneysIntentScopeQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'sync/dto/native-offline-journeys.dto.ts::NativeOfflineJourneysRegisterIntentDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'sync/dto/native-offline-journeys.dto.ts NativeOfflineJourneysRegisterIntentDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'sync/dto/offline-pack-request.dto.ts::OfflinePackRequestDto.school_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'sync/dto/offline-pack-request.dto.ts OfflinePackRequestDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'sync/dto/sync-dataset-preload.dto.ts::SyncDatasetPreloadQueryDto.school_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'sync/dto/sync-dataset-preload.dto.ts SyncDatasetPreloadQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'sync/dto/sync-lease-renew.dto.ts::SyncLeaseRenewDto.school_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'sync/dto/sync-lease-renew.dto.ts SyncLeaseRenewDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'sync/dto/sync-operation-record.dto.ts::SyncOperationAuthorityTupleDto.roles': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'sync/dto/sync-operation-record.dto.ts SyncOperationAuthorityTupleDto: the named role is the grant target, checked against the actor ceiling before the write',
  },
  'sync/dto/sync-operation-record.dto.ts::SyncOperationAuthorityTupleDto.school_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'sync/dto/sync-operation-record.dto.ts SyncOperationAuthorityTupleDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'sync/dto/typed-operation.dto.ts::TypedOfflineOperationIntakeDto.school_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'sync/dto/typed-operation.dto.ts TypedOfflineOperationIntakeDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tertiary-attendance/dto/capture-record.dto.ts::TertiaryAttendanceCaptureCorrectionDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tertiary-attendance/dto/capture-record.dto.ts TertiaryAttendanceCaptureCorrectionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tertiary-attendance/dto/capture-record.dto.ts::TertiaryAttendanceCaptureRecordDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tertiary-attendance/dto/capture-record.dto.ts TertiaryAttendanceCaptureRecordDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tertiary-attendance/dto/capture-remark.dto.ts::TertiaryAttendanceCaptureRemarkDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tertiary-attendance/dto/capture-remark.dto.ts TertiaryAttendanceCaptureRemarkDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tertiary-attendance/dto/capture-signal.dto.ts::TertiaryAttendanceCaptureSignalDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tertiary-attendance/dto/capture-signal.dto.ts TertiaryAttendanceCaptureSignalDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tertiary-attendance/dto/evidence-biometric.dto.ts::TertiaryAttendanceBiometricEnrolmentDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tertiary-attendance/dto/evidence-biometric.dto.ts TertiaryAttendanceBiometricEnrolmentDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tertiary-attendance/dto/evidence-biometric.dto.ts::TertiaryAttendanceBiometricMatchDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tertiary-attendance/dto/evidence-biometric.dto.ts TertiaryAttendanceBiometricMatchDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tertiary-attendance/dto/evidence-nfc.dto.ts::TertiaryAttendanceNfcBatchSubmitDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tertiary-attendance/dto/evidence-nfc.dto.ts TertiaryAttendanceNfcBatchSubmitDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tertiary-attendance/dto/evidence-nfc.dto.ts::TertiaryAttendanceNfcCardRevocationDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tertiary-attendance/dto/evidence-nfc.dto.ts TertiaryAttendanceNfcCardRevocationDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tertiary-attendance/dto/evidence-qr.dto.ts::TertiaryAttendanceQrChallengeIssueDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tertiary-attendance/dto/evidence-qr.dto.ts TertiaryAttendanceQrChallengeIssueDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tertiary-attendance/dto/evidence-qr.dto.ts::TertiaryAttendanceQrResponseSubmitDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tertiary-attendance/dto/evidence-qr.dto.ts TertiaryAttendanceQrResponseSubmitDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tertiary-attendance/dto/session-batch.dto.ts::TertiaryAttendanceSessionBatchDraftDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tertiary-attendance/dto/session-batch.dto.ts TertiaryAttendanceSessionBatchDraftDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tertiary-attendance/dto/session-batch.dto.ts::TertiaryAttendanceSessionBatchPublishDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tertiary-attendance/dto/session-batch.dto.ts TertiaryAttendanceSessionBatchPublishDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tertiary-attendance/dto/session-correction.dto.ts::TertiaryAttendanceSessionCorrectionDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tertiary-attendance/dto/session-correction.dto.ts TertiaryAttendanceSessionCorrectionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tertiary-attendance/dto/session-query.dto.ts::TertiaryAttendancePageQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tertiary-attendance/dto/session-query.dto.ts TertiaryAttendancePageQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tertiary/dto/tertiary-base.dto.ts::TertiarySchoolDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tertiary/dto/tertiary-base.dto.ts TertiarySchoolDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tertiary/dto/tertiary-graduation.dto.ts::TertiaryCertificateVerificationQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tertiary/dto/tertiary-graduation.dto.ts TertiaryCertificateVerificationQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tertiary/dto/tertiary-graduation.dto.ts::TertiaryCertificateVerificationQueryDto.tenant_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tertiary/dto/tertiary-graduation.dto.ts TertiaryCertificateVerificationQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tvet/dto/placement-assessment.dto.ts::PlacementAssessmentSubmissionDto.role': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'tvet/dto/placement-assessment.dto.ts PlacementAssessmentSubmissionDto: the named role is the grant target, checked against the actor ceiling before the write',
  },
  'tvet/dto/tvet-competency-versions.dto.ts::TvetCompetencyApproveAccommodationDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tvet/dto/tvet-competency-versions.dto.ts TvetCompetencyApproveAccommodationDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tvet/dto/tvet-competency-versions.dto.ts::TvetCompetencyAwardDecisionDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tvet/dto/tvet-competency-versions.dto.ts TvetCompetencyAwardDecisionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tvet/dto/tvet-competency-versions.dto.ts::TvetCompetencyCreateProgrammeReferenceDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tvet/dto/tvet-competency-versions.dto.ts TvetCompetencyCreateProgrammeReferenceDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tvet/dto/tvet-competency-versions.dto.ts::TvetCompetencyCreateUnitVersionDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tvet/dto/tvet-competency-versions.dto.ts TvetCompetencyCreateUnitVersionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tvet/dto/tvet-competency-versions.dto.ts::TvetCompetencyOpenAttemptDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tvet/dto/tvet-competency-versions.dto.ts TvetCompetencyOpenAttemptDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tvet/dto/tvet-competency-versions.dto.ts::TvetCompetencyRecordOutcomeDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tvet/dto/tvet-competency-versions.dto.ts TvetCompetencyRecordOutcomeDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'tvet/dto/tvet-competency-versions.dto.ts::TvetCompetencySchoolQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'tvet/dto/tvet-competency-versions.dto.ts TvetCompetencySchoolQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/tertiary-academic-period.dto.ts::AcademicPeriodQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/tertiary-academic-period.dto.ts AcademicPeriodQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/tertiary-academic-period.dto.ts::CreateAcademicPeriodVersionDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/tertiary-academic-period.dto.ts CreateAcademicPeriodVersionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/tertiary-catalogue-publication.dto.ts::PublishCatalogueClosureDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/tertiary-catalogue-publication.dto.ts PublishCatalogueClosureDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/tertiary-course-draft.dto.ts::CreateCourseDraftVersionDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/tertiary-course-draft.dto.ts CreateCourseDraftVersionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/tertiary-lecturer-workload.dto.ts::AssignLecturerDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/tertiary-lecturer-workload.dto.ts AssignLecturerDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/tertiary-lecturer-workload.dto.ts::EndLecturerAssignmentDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/tertiary-lecturer-workload.dto.ts EndLecturerAssignmentDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/tertiary-lecturer-workload.dto.ts::LecturerWorkloadQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/tertiary-lecturer-workload.dto.ts LecturerWorkloadQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/tertiary-offering-browse.dto.ts::BrowseOfferingsQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/tertiary-offering-browse.dto.ts BrowseOfferingsQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/tertiary-offering-publication.dto.ts::PublishOfferingDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/tertiary-offering-publication.dto.ts PublishOfferingDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/tertiary-prerequisite-evaluation.dto.ts::EvaluatePrerequisitesDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/tertiary-prerequisite-evaluation.dto.ts EvaluatePrerequisitesDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/tertiary-programme-draft.dto.ts::CreateProgrammeDraftVersionDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/tertiary-programme-draft.dto.ts CreateProgrammeDraftVersionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/tertiary-registration-draft.dto.ts::DraftScopeDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/tertiary-registration-draft.dto.ts DraftScopeDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/tertiary-section-allocation.dto.ts::AllocateSectionDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/tertiary-section-allocation.dto.ts AllocateSectionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/tertiary-waitlist.dto.ts::JoinWaitlistDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/tertiary-waitlist.dto.ts JoinWaitlistDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/tertiary-waitlist.dto.ts::OfferReleasedSeatDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/tertiary-waitlist.dto.ts OfferReleasedSeatDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/tertiary-waitlist.dto.ts::RespondWaitlistOfferDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/tertiary-waitlist.dto.ts RespondWaitlistOfferDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/university-appointments.dto.ts::InstitutionModelAppointmentListQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/university-appointments.dto.ts InstitutionModelAppointmentListQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/university-appointments.dto.ts::InstitutionModelAppointmentRecordDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/university-appointments.dto.ts InstitutionModelAppointmentRecordDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/university-exam-conflict.dto.ts::DeclareExamConflictDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/university-exam-conflict.dto.ts DeclareExamConflictDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/university-professional-registration.dto.ts::InstitutionModelRegistrationCaseCreateDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/university-professional-registration.dto.ts InstitutionModelRegistrationCaseCreateDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/university-research-calendar.dto.ts::RecordSchoolTimePolicyDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/university-research-calendar.dto.ts RecordSchoolTimePolicyDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/university-research-reminders.dto.ts::RecordReminderConsentDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'university/dto/university-research-reminders.dto.ts RecordReminderConsentDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'university/dto/university-research-supervisor.dto.ts::AssignSupervisorDto.role': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'university/dto/university-research-supervisor.dto.ts AssignSupervisorDto: the named role is the grant target, checked against the actor ceiling before the write',
  },
  'ux-journeys/dto/ux-journeys-support-handoff.dto.ts::UxJourneysCreateSupportHandoffDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'ux-journeys/dto/ux-journeys-support-handoff.dto.ts UxJourneysCreateSupportHandoffDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'ux-journeys/dto/ux-journeys-support-handoff.dto.ts::UxJourneysSupportHandoffListQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'ux-journeys/dto/ux-journeys-support-handoff.dto.ts UxJourneysSupportHandoffListQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'workflow-contract/dto/workflow-outcome-admission.dto.ts::WorkflowAdmissionsQueryDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'workflow-contract/dto/workflow-outcome-admission.dto.ts WorkflowAdmissionsQueryDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'workflow-contract/dto/workflow-outcome-admission.dto.ts::WorkflowEntryAdmissionDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'workflow-contract/dto/workflow-outcome-admission.dto.ts WorkflowEntryAdmissionDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
  'workflow-contract/dto/workflow-outcome-admission.dto.ts::WorkflowOutcomeDeclarationDto.organization_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'workflow-contract/dto/workflow-outcome-admission.dto.ts WorkflowOutcomeDeclarationDto: the supplied leaf is compared with the actor school scope and refused when it is outside those grants',
  },
};

export function isDeclaredAuthorityInput(propertyId: string): boolean {
  return Object.prototype.hasOwnProperty.call(
    AUTHORITY_FIELD_DECLARATION_EXCEPTIONS,
    propertyId,
  );
}
