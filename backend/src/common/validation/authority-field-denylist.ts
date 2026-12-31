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
  | 'DISABLED_ROUTE_LEGACY'
  /**
   * ADR-006 school leaf chosen by the caller: the named check refuses any leaf
   * the caller's route-authorizing roles or grants do not cover, and every read
   * or write is predicated on the principal tenant plus that leaf.
   */
  | 'SCHOOL_LEAF_SELECTOR'
  /** Cross-tenant target honoured only for a proven tenantless platform operator. */
  | 'PLATFORM_OPERATOR_TARGET'
  /**
   * Authority-named but not authority: a closed domain vocabulary (a case role)
   * or public issuer coordinates; it selects or grants no caller authority.
   */
  | 'NON_AUTHORITY_DOMAIN_VALUE'
  /** Validated for wire compatibility but never read; the server derives the value. */
  | 'UNREAD_LEGACY_INPUT'
  /**
   * Must equal a server-held record (a stored effect id, the caller's live
   * roles, a grant scope); a mismatch refuses, it never selects or grants.
   */
  | 'SERVER_RECORD_MATCH';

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
  'auth/role-grants/dto/role-grant-candidates.dto.ts::RoleGrantCandidatesQueryDto.schoolId':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'role-grant-candidates-helper.ts listRoleGrantCandidates (tenant-predicated school row + schoolGrantAuthority: live school_administrator grant at exactly this leaf, or a live platform operator)',
    },
  'tvet/dto/tvet-accommodation-request.dto.ts::TvetAccommodationSchoolQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tvet-accommodation-grant.guard.ts TvetAccommodationGrantGuard (stored named grant at exactly this leaf; the assigned route: the recorded owner of an attempt of that leaf), tenant from the principal',
    },
  'tvet/dto/tvet-accommodation-request.dto.ts::CreateTvetAccommodationRequestDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tvet-accommodation-grant.guard.ts TvetAccommodationGrantGuard (stored named grant at exactly this leaf; the assigned route: the recorded owner of an attempt of that leaf), tenant from the principal',
    },
  'tvet/dto/tvet-accommodation-request.dto.ts::ApproveTvetAccommodationRequestDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tvet-accommodation-grant.guard.ts TvetAccommodationGrantGuard (stored named grant at exactly this leaf; the assigned route: the recorded owner of an attempt of that leaf), tenant from the principal',
    },
  'tvet/dto/tvet-competency-versions.dto.ts::TvetCompetencyAccommodationListQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tvet-accommodation-grant.guard.ts TvetAccommodationGrantGuard (stored named grant at exactly this leaf), tenant from the principal',
    },
  'auth/role-grants/dto/role-grants.dto.ts::RoleGrantIssueDto.role': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'role-grant-rules.helper.ts grantorAuthorized (closed ROLE_GRANTORS: only the operator grants school_administrator; platform_operator never issued)',
  },
  'auth/role-grants/dto/role-grants.dto.ts::RoleGrantIssueDto.organization_id':
    {
      declarationClass: 'ADMIN_GRANT_TARGET',
      check:
        'role-grant-rules.helper.ts grantorAuthorized (live administrator grant at exactly this leaf) + assertLeafSchool',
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
  'cohort-profiles/dto/cohort-profiles-membership.dto.ts::CohortProfilesMembershipDraftDto.tenant_id':
    {
      declarationClass: 'PLATFORM_OPERATOR_TARGET',
      check:
        'cohort-profiles/cohort-profile-lifecycle.helper.ts requireDrafter (line 20: a drafter named at platform scope, before any read; the port default refuses everyone); the draft is written for exactly this tenant (tested: cohort-membership-lifecycle.spec.ts FR-004)',
    },
  'cohort-profiles/dto/cohort-profiles-membership.dto.ts::CohortProfilesMembershipPublishDto.tenant_id':
    {
      declarationClass: 'PLATFORM_OPERATOR_TARGET',
      check:
        'cohort-profiles/cohort-profile-lifecycle.helper.ts requireApprover (line 30: an approver named at platform scope); the draft is read by id and this tenant, so another tenant finds none (tested: cohort-membership-lifecycle.spec.ts FR-004 and "finds no draft of another tenant")',
    },
  'cohort-profiles/dto/cohort-profiles-membership.dto.ts::CohortProfilesMembershipListQueryDto.tenant_id':
    {
      declarationClass: 'PLATFORM_OPERATOR_TARGET',
      check:
        'cohort-profiles/cohort-profile-lifecycle.helper.ts requireReader (line 41: a drafter or approver named at platform scope); both lists are predicated on this tenant (tested: cohort-membership-lifecycle.spec.ts FR-004)',
    },
  'communication/audiences/dto/comm-audience.dto.ts::DraftCommAudienceDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'communication/audiences/comm-lifecycle.helper.ts requireCommSchool (line 40: school of the session tenant) + requireCommAuthor (line 54: communication.dispatch at exactly this school; deny-all default) (tested: comm-audience.service.spec.ts FR-004)',
    },
  'communication/audiences/dto/comm-audience.dto.ts::PublishCommAudienceDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'communication/audiences/comm-lifecycle.helper.ts requireCommSchool (line 40) + comm-approver.port.ts requireNamedCommApprover (line 51: named approver at exactly this school); the draft is read at session tenant + this school (tested: comm-audience.service.spec.ts FR-004)',
    },
  'communication/audiences/dto/comm-audience.dto.ts::CommAudienceListQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'communication/audiences/comm-lifecycle.helper.ts requireCommSchool (line 40), then the named approver or requireCommAuthor (line 54) at exactly this school; every read is predicated on tenant + school (tested: comm-audience.service.spec.ts FR-004)',
    },
  'communication/quiet-hours-policy/dto/comm-quiet-hours-policy.dto.ts::DraftCommQuietHoursDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'communication/audiences/comm-lifecycle.helper.ts requireCommSchool (line 40) + requireCommAuthor (line 54: communication.dispatch at exactly this school; deny-all default) (tested: comm-quiet-hours-policy.service.spec.ts FR-004)',
    },
  'communication/quiet-hours-policy/dto/comm-quiet-hours-policy.dto.ts::SignCommQuietHoursDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'communication/audiences/comm-lifecycle.helper.ts requireCommSchool (line 40) + comm-approver.port.ts requireNamedCommApprover (line 51: named approver at exactly this school); the draft is read at session tenant + this school (tested: comm-quiet-hours-policy.service.spec.ts FR-004)',
    },
  'communication/quiet-hours-policy/dto/comm-quiet-hours-policy.dto.ts::CommQuietHoursListQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'communication/audiences/comm-lifecycle.helper.ts requireCommSchool (line 40), then the named approver or requireCommAuthor (line 54) at exactly this school; every read is predicated on tenant + school (tested: comm-quiet-hours-policy.service.spec.ts FR-004)',
    },
  'auth/duty-conflicts/dto/duty-rules.dto.ts::SchoolDutyRuleDraftDto.organization_id':
    {
      declarationClass: 'ADMIN_GRANT_TARGET',
      check:
        'duty-rules-access.helper.ts assertMayActOnDutyRules (school row under the session tenant, then drafting authority at exactly this school; port default refuses)',
    },
  'auth/duty-conflicts/dto/duty-rules.dto.ts::SchoolDutyRuleDecisionDto.organization_id':
    {
      declarationClass: 'ADMIN_GRANT_TARGET',
      check:
        'duty-rules-access.helper.ts assertMayActOnDutyRules (school row under the session tenant, then named approver at exactly this school; port default refuses)',
    },
  'auth/duty-conflicts/dto/duty-rules.dto.ts::SchoolDutyRulePublishDto.organization_id':
    {
      declarationClass: 'ADMIN_GRANT_TARGET',
      check:
        'duty-rules-access.helper.ts assertMayActOnDutyRules (school row under the session tenant, then named approver at exactly this school; port default refuses)',
    },
  'auth/duty-conflicts/dto/duty-rules.dto.ts::SchoolDutyRuleListQueryDto.organization_id':
    {
      declarationClass: 'ADMIN_GRANT_TARGET',
      check:
        'duty-rules-access.helper.ts assertMayActOnDutyRules (school row under the session tenant, then drafting authority or named approver at exactly this school; port default refuses)',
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
  'auth/dto/principal-capabilities.dto.ts::PrincipalCapabilitiesIssueGrantDto.organization_id':
    {
      declarationClass: 'ADMIN_GRANT_TARGET',
      check:
        "auth/principal-capabilities.service.ts PrincipalCapabilitiesService.issueIn (delegableSet over the actor's own live grants at this same-tenant leaf, then principal-capabilities.helper.ts assertWithinCeiling; tenant from the principal)",
    },
  'auth/dto/principal-capabilities.dto.ts::PrincipalCapabilitiesDelegableQueryDto.organization_id':
    {
      declarationClass: 'ADMIN_GRANT_TARGET',
      check:
        "auth/principal-capabilities.service.ts PrincipalCapabilitiesService.delegableSet (same-tenant leaf only; computed solely from the caller's own live grants, so it discloses no other authority)",
    },
  'auth/dto/principal-capabilities.dto.ts::PrincipalCapabilitiesGrantListQueryDto.organization_id':
    {
      declarationClass: 'ADMIN_GRANT_TARGET',
      check:
        "auth/principal-capabilities.guard.ts PrincipalCapabilityGuard.canActivate (scope 'query': evaluatePrincipalAuthority over live TENANT or exactly-this-SCHOOL grants for access.grant.read)",
    },
  'auth/dto/principal-capabilities.dto.ts::PrincipalCapabilitiesPermissionCheckDto.organization_id':
    {
      declarationClass: 'ADMIN_GRANT_TARGET',
      check:
        "auth/principal-access-admin.service.ts PrincipalAccessAdminService.check (evaluates only the caller's own grants at that leaf; nothing about another principal or school is disclosed)",
    },
  'auth/dto/principal-capabilities.dto.ts::PrincipalCapabilitiesComposeCustomRoleDto.organization_id':
    {
      declarationClass: 'ADMIN_GRANT_TARGET',
      check:
        "auth/principal-capabilities.guard.ts PrincipalCapabilityGuard.canActivate (scope 'body': evaluatePrincipalAuthority for access.custom_role.compose at exactly this leaf)",
    },
  'auth/dto/principal-capabilities.dto.ts::PrincipalCapabilitiesExitFenceDto.organization_id':
    {
      declarationClass: 'ADMIN_GRANT_TARGET',
      check:
        "auth/principal-capabilities.guard.ts PrincipalCapabilityGuard.canActivate (scope 'body': evaluatePrincipalAuthority for access.exit.fence at exactly this leaf)",
    },
  'auth/dto/principal-capabilities.dto.ts::PrincipalCapabilitiesExitListQueryDto.organization_id':
    {
      declarationClass: 'ADMIN_GRANT_TARGET',
      check:
        "auth/principal-capabilities.guard.ts PrincipalCapabilityGuard.canActivate (scope 'query': evaluatePrincipalAuthority for access.exit.read at exactly this leaf)",
    },
  'auth/dto/principal-capabilities.dto.ts::PrincipalCapabilitiesOrganizationQueryDto.organization_id':
    {
      declarationClass: 'ADMIN_GRANT_TARGET',
      check:
        "auth/principal-capabilities.guard.ts PrincipalCapabilityGuard.canActivate (scope 'query': evaluatePrincipalAuthority at exactly this leaf for access.custom_role.compose / access.exit.read)",
    },
  'academic/dto/academic-assessment-assignments.dto.ts::AcademicStructureAssignmentListQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'academic/assessment-definition-persistence.helper.ts assertSchoolInTenant (same-tenant organization + assertSchoolInScope over the RolesGuard-authorized scope; called by assessment-assignments-read.helper.ts listMyAssignments)',
    },
  'academic/dto/programs-list-query.dto.ts::ProgramsListQueryDto.organizationId':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'academic/program-organization-scope.helper.ts resolveProgramOrganization -> common/organization-tenant-guard.ts assertOrganizationInTenant (same-tenant organization + assertScopeCoversOrganization over resolveActorCapabilityOrganizationScope; called by programs.service.ts findAll)',
    },
  'academic/dto/programs-list-query.dto.ts::ProgramsListQueryDto.schoolId': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'academic/programs-list-page.helper.ts (legacy alias; must equal organizationId when both are sent) -> academic/program-organization-scope.helper.ts resolveProgramOrganization -> assertOrganizationInTenant (same-tenant + assertScopeCoversOrganization; programs.service.ts findAll)',
  },
  'admissions/dto/admissions-lead-staff.dto.ts::AdmissionsLeadConvertDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'admissions/admissions-school-scope.helper.ts AdmissionsSchoolScope.assert (exact admissions capability grant must cover the leaf; deny-all NoAdmissionsCapabilityGrants until OWNER-GRANT-001; queries then predicate tenant + leaf)',
    },
  'admissions/dto/admissions-lead-staff.dto.ts::AdmissionsLeadFollowUpDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'admissions/admissions-school-scope.helper.ts AdmissionsSchoolScope.assert (exact admissions capability grant must cover the leaf; deny-all NoAdmissionsCapabilityGrants until OWNER-GRANT-001; queries then predicate tenant + leaf)',
    },
  'admissions/dto/admissions-lead-staff.dto.ts::AdmissionsLeadListQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'admissions/admissions-school-scope.helper.ts AdmissionsSchoolScope.assert (exact admissions capability grant must cover the leaf; deny-all NoAdmissionsCapabilityGrants until OWNER-GRANT-001; queries then predicate tenant + leaf)',
    },
  'admissions/dto/appeal.dto.ts::FileAppealDto.organization_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'admissions/admissions-school-scope.helper.ts AdmissionsSchoolScope.assert (exact admissions capability grant must cover the leaf; deny-all NoAdmissionsCapabilityGrants until OWNER-GRANT-001; queries then predicate tenant + leaf)',
  },
  'admissions/dto/appeal.dto.ts::ResolveAppealDto.organization_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'admissions/admissions-school-scope.helper.ts AdmissionsSchoolScope.assert (exact admissions capability grant must cover the leaf; deny-all NoAdmissionsCapabilityGrants until OWNER-GRANT-001; queries then predicate tenant + leaf)',
  },
  'admissions/dto/correct-application.dto.ts::CorrectApplicationDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'admissions/admissions-school-scope.helper.ts AdmissionsSchoolScope.assert (exact admissions capability grant must cover the leaf; deny-all NoAdmissionsCapabilityGrants until OWNER-GRANT-001; queries then predicate tenant + leaf)',
    },
  'admissions/dto/evidence-item.dto.ts::AdmissionsEvidenceIntentDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'admissions/admissions-school-scope.helper.ts AdmissionsSchoolScope.assert (exact admissions capability grant must cover the leaf; deny-all NoAdmissionsCapabilityGrants until OWNER-GRANT-001; queries then predicate tenant + leaf)',
    },
  'admissions/dto/issue-offer.dto.ts::IssueOfferDto.organization_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'admissions/admissions-school-scope.helper.ts AdmissionsSchoolScope.assert (exact admissions capability grant must cover the leaf; deny-all NoAdmissionsCapabilityGrants until OWNER-GRANT-001; queries then predicate tenant + leaf)',
  },
  'admissions/dto/list-applications.query.dto.ts::AdmissionsApplicationScopeQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'admissions/admissions-school-scope.helper.ts AdmissionsSchoolScope.assert (exact admissions capability grant must cover the leaf; deny-all NoAdmissionsCapabilityGrants until OWNER-GRANT-001; queries then predicate tenant + leaf)',
    },
  'admissions/dto/list-applications.query.dto.ts::AdmissionsLeadFollowUpHistoryQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'admissions/admissions-school-scope.helper.ts AdmissionsSchoolScope.assert (exact admissions capability grant must cover the leaf; deny-all NoAdmissionsCapabilityGrants until OWNER-GRANT-001; queries then predicate tenant + leaf)',
    },
  'admissions/dto/list-applications.query.dto.ts::AdmissionsListApplicationsQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'admissions/admissions-school-scope.helper.ts AdmissionsSchoolScope.assert (exact admissions capability grant must cover the leaf; deny-all NoAdmissionsCapabilityGrants until OWNER-GRANT-001; queries then predicate tenant + leaf)',
    },
  'admissions/dto/record-decision.dto.ts::RecordDecisionDto.organization_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'admissions/admissions-school-scope.helper.ts AdmissionsSchoolScope.assert (exact admissions capability grant must cover the leaf; deny-all NoAdmissionsCapabilityGrants until OWNER-GRANT-001; queries then predicate tenant + leaf)',
  },
  'admissions/dto/record-review.dto.ts::RecordReviewDto.organization_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'admissions/admissions-school-scope.helper.ts AdmissionsSchoolScope.assert (exact admissions capability grant must cover the leaf; deny-all NoAdmissionsCapabilityGrants until OWNER-GRANT-001; queries then predicate tenant + leaf)',
  },
  'admissions/dto/request-evidence.dto.ts::RequestEvidenceDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'admissions/admissions-school-scope.helper.ts AdmissionsSchoolScope.assert (exact admissions capability grant must cover the leaf; deny-all NoAdmissionsCapabilityGrants until OWNER-GRANT-001; queries then predicate tenant + leaf)',
    },
  'admissions/dto/reserve-capacity.dto.ts::ReserveCapacityDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'admissions/admissions-school-scope.helper.ts AdmissionsSchoolScope.assert (exact admissions capability grant must cover the leaf; deny-all NoAdmissionsCapabilityGrants until OWNER-GRANT-001; queries then predicate tenant + leaf)',
    },
  'admissions/dto/respond-offer.dto.ts::AdmissionsRespondOfferDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'admissions/admissions-school-scope.helper.ts AdmissionsSchoolScope.assert (exact admissions capability grant must cover the leaf; deny-all NoAdmissionsCapabilityGrants until OWNER-GRANT-001; queries then predicate tenant + leaf)',
    },
  'admissions/dto/withdraw-application.dto.ts::AdmissionsWithdrawApplicationDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'admissions/admissions-school-scope.helper.ts AdmissionsSchoolScope.assert (exact admissions capability grant must cover the leaf; deny-all NoAdmissionsCapabilityGrants until OWNER-GRANT-001; queries then predicate tenant + leaf)',
    },
  'alumni-outcomes/dto/alumni-outcomes-employment.dto.ts::AlumniOutcomesEmploymentQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni-outcomes/alumni-outcomes-scope.helper.ts resolveAlumniOutcomesContext (assertScopeCoversOrganization over the RolesGuard-authorized scope; every query then uses leafWhere tenant + leaf)',
    },
  'alumni-outcomes/dto/alumni-outcomes-employment.dto.ts::AlumniOutcomesFreezeCohortDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni-outcomes/alumni-outcomes-scope.helper.ts resolveAlumniOutcomesContext (assertScopeCoversOrganization over the RolesGuard-authorized scope; every query then uses leafWhere tenant + leaf)',
    },
  'alumni-outcomes/dto/alumni-outcomes-geography.dto.ts::AlumniOutcomesApproveChapterDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni-outcomes/alumni-outcomes-scope.helper.ts resolveAlumniOutcomesContext (assertScopeCoversOrganization over the RolesGuard-authorized scope; every query then uses leafWhere tenant + leaf)',
    },
  'alumni-outcomes/dto/alumni-outcomes-geography.dto.ts::AlumniOutcomesChapterListQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni-outcomes/alumni-outcomes-scope.helper.ts resolveAlumniOutcomesContext (assertScopeCoversOrganization over the RolesGuard-authorized scope; every query then uses leafWhere tenant + leaf)',
    },
  'alumni-outcomes/dto/alumni-outcomes-geography.dto.ts::AlumniOutcomesCreateChapterDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni-outcomes/alumni-outcomes-scope.helper.ts resolveAlumniOutcomesContext (assertScopeCoversOrganization over the RolesGuard-authorized scope; every query then uses leafWhere tenant + leaf)',
    },
  'alumni-outcomes/dto/alumni-outcomes-geography.dto.ts::AlumniOutcomesGeographyQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni-outcomes/alumni-outcomes-scope.helper.ts resolveAlumniOutcomesContext (assertScopeCoversOrganization over the RolesGuard-authorized scope; every query then uses leafWhere tenant + leaf)',
    },
  'alumni-outcomes/dto/alumni-outcomes-metric.dto.ts::AlumniOutcomesActivateMetricDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni-outcomes/alumni-outcomes-scope.helper.ts resolveAlumniOutcomesContext (assertScopeCoversOrganization over the RolesGuard-authorized scope; every query then uses leafWhere tenant + leaf)',
    },
  'alumni-outcomes/dto/alumni-outcomes-metric.dto.ts::AlumniOutcomesKillSwitchDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni-outcomes/alumni-outcomes-scope.helper.ts resolveAlumniOutcomesContext (assertScopeCoversOrganization over the RolesGuard-authorized scope; every query then uses leafWhere tenant + leaf)',
    },
  'alumni-outcomes/dto/alumni-outcomes-metric.dto.ts::AlumniOutcomesScopeQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni-outcomes/alumni-outcomes-scope.helper.ts resolveAlumniOutcomesContext (assertScopeCoversOrganization over the RolesGuard-authorized scope; every query then uses leafWhere tenant + leaf)',
    },
  'alumni-outcomes/dto/alumni-outcomes-metric.dto.ts::AlumniOutcomesWithdrawMetricDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni-outcomes/alumni-outcomes-scope.helper.ts resolveAlumniOutcomesContext (assertScopeCoversOrganization over the RolesGuard-authorized scope; every query then uses leafWhere tenant + leaf)',
    },
  'alumni-outcomes/dto/alumni-outcomes-regulator.dto.ts::AlumniOutcomesRegulatorCorrectionDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni-outcomes/alumni-outcomes-scope.helper.ts resolveAlumniOutcomesContext (assertScopeCoversOrganization over the RolesGuard-authorized scope; every query then uses leafWhere tenant + leaf)',
    },
  'alumni-outcomes/dto/alumni-outcomes-regulator.dto.ts::AlumniOutcomesRegulatorSubmissionDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni-outcomes/alumni-outcomes-scope.helper.ts resolveAlumniOutcomesContext (assertScopeCoversOrganization over the RolesGuard-authorized scope; every query then uses leafWhere tenant + leaf)',
    },
  'alumni-outcomes/dto/alumni-outcomes-wire-prerequisite.dto.ts::AlumniWirePrerequisiteDraftDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni-outcomes/alumni-wire-prerequisites.service.ts AlumniWirePrerequisitesService.proveSchool (after the RolesGuard scope check, operationalSchoolExists in the caller tenant comes first, before any read or write, else ALUMNI.EVIDENCE.UNAVAILABLE)',
    },
  'alumni-outcomes/dto/alumni-outcomes-wire-prerequisite.dto.ts::AlumniWirePrerequisitePublishDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni-outcomes/alumni-wire-prerequisites.service.ts AlumniWirePrerequisitesService.proveSchool (the operational-school proof comes first, before the draft is read; publishWirePrerequisite then asks separately who may approve)',
    },
  'alumni-outcomes/dto/alumni-outcomes-wire.dto.ts::AlumniOutcomesInitiateWireDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni-outcomes/alumni-outcomes-scope.helper.ts resolveAlumniOutcomesContext (assertScopeCoversOrganization over the RolesGuard-authorized scope; every query then uses leafWhere tenant + leaf)',
    },
  'alumni-outcomes/dto/alumni-outcomes-wire.dto.ts::AlumniOutcomesWireReconcileQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni-outcomes/alumni-outcomes-scope.helper.ts resolveAlumniOutcomesContext (assertScopeCoversOrganization over the RolesGuard-authorized scope; every query then uses leafWhere tenant + leaf)',
    },
  'alumni/dto/alumni-event-model.dto.ts::AlumniEventCreateDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni/alumni-event-model.helper.ts assertOrganizationInScope (leaf must be one of the schools AlumniEventCapabilityGuard found the exact capability in; called by alumni-event-version.helper.ts createAlumniEvent)',
    },
  'alumni/dto/alumni-event-model.dto.ts::AlumniEventLocationValidateDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni/alumni-event-model.helper.ts assertOrganizationInScope (capability-guard school set; called by alumni-event-setup.helper.ts validateEventLocation)',
    },
  'alumni/dto/alumni-event-model.dto.ts::AlumniEventPolicyCreateDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni/alumni-event-model.helper.ts assertOrganizationInScope (capability-guard school set; called by alumni-event-setup.helper.ts createRegistrationPolicy)',
    },
  'alumni/dto/alumni-event-operations.dto.ts::AlumniEventOpsIntentDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni/alumni-onboarding-events-contribution.helper.ts resolveStaffActor (scopeCoversOrganization over the RolesGuard-authorized scope, role rows or the schools holding the @AdmitsSchoolGrant capability, then per-leaf capability grants)',
    },
  'alumni/dto/alumni-job-moderation-queue.dto.ts::AlumniJobModerationPageQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni/alumni-job-moderation-queue.helper.ts admitModerator -> alumni-jobs-community.ports.ts requireCapability (alumni.job.moderate held at exactly this leaf; deny-all UNCONFIGURED ports)',
    },
  'alumni/dto/alumni-jobs-community.dto.ts::AlumniCommunityLinkPublishDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni/alumni-jobs-community.ports.ts requireCapability (alumni.community.link held at exactly this leaf; called by alumni-community-link.helper.ts publishCommunityLink)',
    },
  'alumni/dto/alumni-jobs-community.dto.ts::AlumniJobsCreatePostingDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni/alumni-jobs-community.ports.ts requireCapability (alumni.job.post held at exactly this leaf; called by alumni-job-postings.helper.ts createJobPosting)',
    },
  'alumni/dto/alumni-jobs-community.dto.ts::AlumniNewsletterComposeDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni/alumni-jobs-community.ports.ts requireCapability (alumni.newsletter.compose held at exactly this leaf; called by alumni-newsletter.helper.ts composeNewsletter)',
    },
  'alumni/dto/alumni-onboarding-events-contribution.dto.ts::AlumniOnboardFieldPublicationDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        "alumni/alumni-onboarding-binding.helper.ts putFieldPublication (the leaf only selects the caller's own alumni_identity_bindings row: tenant + leaf + principal_id; 404 otherwise)",
    },
  'alumni/dto/alumni-onboarding-events-contribution.dto.ts::AlumniOnboardIssueInvitationDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni/alumni-onboarding-events-contribution.helper.ts resolveStaffActor (scopeCoversOrganization over the RolesGuard-authorized scope, role rows or the schools holding the @AdmitsSchoolGrant capability)',
    },
  'alumni/dto/alumni-service-contribution.dto.ts::AlumniServiceContributionIntentDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni/alumni-onboarding-events-contribution.helper.ts resolveStaffActor (scopeCoversOrganization over the RolesGuard-authorized scope, role rows or the schools holding the @AdmitsSchoolGrant capability)',
    },
  // Wiring wave a2, the participation definition school selector.
  // Ledger BM-158; review merge-receipts/verifier-wave-a2-list-entries.json;
  // supervisor ruling 2026-12-23, owner confirms before main.
  'analytics/dto/participation-definition.dto.ts::ParticipationDefinitionSchoolQueryDto.schoolId':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'analytics/participation-definition-request.helper.ts definitionContext (tenant from the principal, assertSchoolOfTenant) + participation-definition-lifecycle.service.ts assertApprover for that school in every method; reads and writes predicate tenant + leaf (definitionLeaf)',
    },
  'analytics/dto/support-cue.dto.ts::SupportCueQueueQueryDto.organization_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'analytics/support-cues-review-queue.helper.ts readSupportCueReviewQueue (assertScopeCoversOrganization over the capability-granted school set from AnalyticsCapabilityGuard)',
  },
  'assessments/dto/lms-quiz-journey.dto.ts::LmsQuizJourneyAnswerDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'assessments/lms-quiz-journey.helper.ts assertLmsSchoolInScope (scopeCoversOrganization over the RolesGuard-authorized scope before any read; queries predicate tenant + leaf)',
    },
  'assessments/dto/lms-quiz-journey.dto.ts::LmsQuizJourneyExtensionDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'assessments/lms-quiz-journey.helper.ts assertLmsSchoolInScope (scopeCoversOrganization over the RolesGuard-authorized scope before any read; queries predicate tenant + leaf)',
    },
  'assessments/dto/lms-quiz-journey.dto.ts::LmsQuizJourneyPublishDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'assessments/lms-quiz-journey.helper.ts assertLmsSchoolInScope (scopeCoversOrganization over the RolesGuard-authorized scope before any read; queries predicate tenant + leaf)',
    },
  'assessments/dto/lms-quiz-journey.dto.ts::LmsQuizJourneyReconcileDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'assessments/lms-quiz-journey.helper.ts assertLmsSchoolInScope (scopeCoversOrganization over the RolesGuard-authorized scope before any read; queries predicate tenant + leaf)',
    },
  'assessments/dto/lms-quiz-journey.dto.ts::LmsQuizJourneyScopeQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'assessments/lms-quiz-journey.helper.ts assertLmsSchoolInScope (scopeCoversOrganization over the RolesGuard-authorized scope before any read; queries predicate tenant + leaf)',
    },
  'assessments/dto/lms-quiz-journey.dto.ts::LmsQuizJourneyStartDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'assessments/lms-quiz-journey.helper.ts assertLmsSchoolInScope (scopeCoversOrganization over the RolesGuard-authorized scope before any read; queries predicate tenant + leaf)',
    },
  'assessments/dto/lms-quiz-journey.dto.ts::LmsQuizJourneySubmitDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'assessments/lms-quiz-journey.helper.ts assertLmsSchoolInScope (scopeCoversOrganization over the RolesGuard-authorized scope before any read; queries predicate tenant + leaf)',
    },
  'assets/dto/asset-accounting-policy-versions.dto.ts::AssetAccountingPolicyVersionDto.organizationId':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'assets/asset-accounting-policy.helper.ts publishAccountingPolicyVersion (same-tenant organization + leafCovers over resolveAssetLeafContext capability leaves)',
    },
  'assets/dto/asset-policy-versions.dto.ts::AssetApprovalDeclarationDto.organizationId':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'assets/asset-policy-scope.helper.ts assertPolicySchool (same-tenant organization + scopeCoversOrganization over resolveAssetCapability scope; called by asset-policy-versions.service.ts declareApproval)',
    },
  'assets/dto/asset-policy-versions.dto.ts::AssetPolicyListQueryDto.organizationId':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'assets/asset-policy-scope.helper.ts assertPolicySchool (same-tenant organization + scopeCoversOrganization; asset-policy-versions.service.ts listVersions/listApprovals)',
    },
  'assets/dto/asset-policy-versions.dto.ts::AssetPolicyVersionDto.organizationId':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'assets/asset-policy-scope.helper.ts assertPolicySchool (same-tenant organization + scopeCoversOrganization; asset-policy-versions.service.ts publishVersion)',
    },
  'assets/dto/asset-stock-model.dto.ts::AssetStockModelRegisterQueryDto.organizationId':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'assets/asset-register-read.helper.ts readAssetRegister (leafCovers over resolveAssetLeafContext capability leaves)',
    },
  'assets/dto/assets.dto.ts::CreateInventoryItemDto.organization_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'assets/asset-inventory-scope.helper.ts resolveInventoryOrganizationId (same-tenant organization + scopeCoversOrganization over the inventory-write role scope)',
  },
  'assets/journeys/dto/asj-alerts.dto.ts::AssetJourneyAlertsQueryDto.organizationId':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'assets/journeys/asj-alerts.service.ts authorize (administrator role scope must cover the leaf via resolveActorCapabilityOrganizationScope + scopeCoversOrganization; every query predicates tenant + leaf)',
    },
  'assets/journeys/dto/asj-common.dto.ts::AssetJourneyIntentDto.organizationId':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'assets/journeys/asj-context.helper.ts resolveJourneyScope (resolveActorCapabilityOrganizationScope for the stage capability must cover the leaf; queries use scopeWhere tenant + leaf)',
    },
  'assets/journeys/dto/asj-common.dto.ts::AssetJourneyPageQueryDto.organizationId':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'assets/journeys/asj-context.helper.ts resolveJourneyScope (stage capability scope must cover the leaf; scopeWhere tenant + leaf)',
    },
  'assets/journeys/dto/asj-custody.dto.ts::AssetJourneyHandoverDto.organizationId':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'assets/journeys/asj-context.helper.ts resolveJourneyScope (called by asj-handover.service.ts createHandover)',
    },
  'assets/journeys/dto/asj-scan.dto.ts::AssetJourneyScanBatchDto.organizationId':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'assets/journeys/asj-context.helper.ts resolveJourneyScope (asset.scan.capture; called by asj-scan-intents.service.ts ingest)',
    },
  'audit/dto/security-audit.dto.ts::SecurityAuditApproveGrantDto.tenant_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'auth/roles.guard.ts RolesGuard.canActivate (getSuppliedTenantClaim: a body tenant_id unequal to the principal tenant is refused; the route declares no CrossTenantResourceTarget) + audit/audit-access-grants.controller.ts AuditAccessGrantsController.actor (deny-by-default exceptional-disclosure capability)',
  },
  'audit/dto/security-audit.dto.ts::SecurityAuditCreateExportDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'audit/audit-export.helper.ts assertAuditExportScope (scopeCoversOrganization over the actor organization scope; a tenant-wide export needs a tenant-wide grant)',
    },
  'audit/dto/security-audit.dto.ts::SecurityAuditRequestGrantDto.tenant_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'auth/roles.guard.ts RolesGuard.canActivate (getSuppliedTenantClaim: a body tenant_id unequal to the principal tenant is refused; no CrossTenantResourceTarget) + audit/audit-access-grants.controller.ts AuditAccessGrantsController.actor (deny-by-default capability)',
  },
  'audit/dto/security-audit.dto.ts::SecurityAuditTenantQueryDto.tenant_id': {
    declarationClass: 'LEGACY_PRINCIPAL_ECHO',
    check:
      'audit/security-audit-actor.helper.ts resolveSecurityAuditActor (a tenant principal always acts in its session tenant; only a support principal under an authorizeAuditDisclosure exceptional grant targets another) + auth/roles.guard.ts getSuppliedTenantClaim mismatch refusal',
  },
  'audit/integrity/dto/durable-process-audit-query.dto.ts::DurableProcessAuditEventsQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'audit/integrity/audit-events-scope.helper.ts resolveAuditEventsScope (non-operator: the leaf must be one the RolesGuard-authorized rows hold, then the school audit capability at that leaf)',
    },
  'audit/integrity/dto/durable-process-audit-query.dto.ts::DurableProcessAuditEventsQueryDto.tenant_id':
    {
      declarationClass: 'PLATFORM_OPERATOR_TARGET',
      check:
        'audit/integrity/audit-events-scope.helper.ts resolveAuditEventsScope (honoured only for a tenantless global PLATFORM_ADMIN holding the operator search capability; a tenant principal uses its session tenant) + auth/roles.guard.ts crossTenantTargetProven',
    },
  'audit/integrity/dto/durable-process-audit-query.dto.ts::DurableProcessAuditIntegrityQueryDto.tenant_id':
    {
      declarationClass: 'PLATFORM_OPERATOR_TARGET',
      check:
        'audit/integrity/audit-integrity.service.ts AuditIntegrityService.verify (global operator with audit.integrity.verify only) + auth/roles.guard.ts crossTenantTargetProven',
    },
  'auth-ceremonies/dto/auth-ceremonies-application.dto.ts::AuthCeremoniesSubmitApplicationDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'auth-ceremonies/capability-decision.helper.ts decideOperation (snapshot leaf must equal the requested leaf and application.submit must be granted there; grant source is empty) + CeremonyReleaseGuard (route disabled in release 1)',
    },
  // Wiring wave a2, the subject catalogue school selector.
  // Ledger BM-158; review merge-receipts/verifier-wave-a2-list-entries.json;
  // supervisor ruling 2026-12-23, owner confirms before main.
  'billing/dto/subject-catalogue.dto.ts::SubjectCatalogueSchoolDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'billing/subject-catalogue.service.ts SubjectCatalogueService.publish finds the draft by tenant + leaf and asks the school-named approver of that leaf on the writing transaction; draft and list (DraftSubjectCatalogueDto and ListSubjectCatalogueDto inherit this field) check no authority on the leaf: draft accepts any school of the tenant and writes a draft row for it, list reads the drafts of tenant + leaf without looking the school up. GATE: mount neither without an authority check on the leaf; today no route mounts these DTOs (the subject-catalogue routes are not mounted)',
    },
  'boarding/dto/boarding-leave-policy.dto.ts::ConfigureLeavePolicyDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'boarding/boarding-leave-policy-publish.helper.ts configureLeavePolicy (same-tenant leaf must be inside the RolesGuard-authorized boarding scope) [AUTHFIELD-BOARDING-001]',
    },
  'boarding/dto/boarding.dto.ts::ConfigurePlacementPolicyDto.organization_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'boarding/boarding-placement-policy.helper.ts configurePlacementPolicy (same-tenant leaf must be inside the RolesGuard-authorized boarding scope) [AUTHFIELD-BOARDING-001]',
  },
  'clinical-encounters/dto/publish-consent-policy.dto.ts::PublishConsentPolicyDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'clinical-encounters/clinical-consent-policy.service.ts ClinicalConsentPolicyService.publish (scopeCoversOrganization over the RolesGuard-authorized scope, else 403)',
    },
  'communication/dto/comm-emergency.dto.ts::CommEmergencyScopedStepDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'communication/emergency/comm-emergency.service.ts CommEmergencyService.gate (requireEmergencyAdmission + requireCommCapability for this leaf, DenyAllCommCapabilityGrants); acknowledge carries no capability: the leaf only selects the incident (loadEmergencyIncident tenant + leaf + id) and comm-emergency-rules.helper.ts acknowledgementViolation requires the actor to be a named recipient',
    },
  'communication/dto/comm-outbox.dto.ts::CommDispatchStateQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'communication/outbox/comm-capability-grants.ts requireCommCapability (capability granted at exactly this leaf; DenyAllCommCapabilityGrants default; called by comm-dispatch-state.service.ts read)',
    },
  'communication/dto/comm-outbox.dto.ts::CommOutboxEnqueueDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'communication/outbox/comm-capability-grants.ts requireCommCapability (capability at exactly this leaf; deny-all default; called by comm-outbox.service.ts enqueue)',
    },
  'communication/dto/comm-outbox.dto.ts::CommOutboxListQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'communication/outbox/comm-capability-grants.ts requireCommCapability (capability at exactly this leaf; deny-all default; called by comm-outbox.service.ts list)',
    },
  'communication/dto/communication-preview-check.dto.ts::CreatePreviewCheckDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'common/organization-tenant-guard.ts assertOrganizationAccessibleToActor (same-tenant organization + resolveActorCapabilityOrganizationScope(COMM_SENDER_ROLES) must cover it)',
    },
  'consents/dto/consent-scope.dto.ts::ConsentScopeGrantDto.organization_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      "consents/consent-authority.helper.ts subjectOrganization (STUDENT: must equal the scoped student's own school; otherwise scopeCoversOrganization over the actor scope)",
  },
  'counseling/dto/policy.dto.ts::CounselingCreatePolicyDraftDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'counseling/counseling-policy.service.ts CounselingPolicyService.writeDraft (same-tenant organization + counseling policy-draft capability held at exactly this leaf)',
    },
  'disciplinary/dto/conduct-appeal.dto.ts::CreateConductPolicyVersionDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        "disciplinary/conduct/conduct-policy-version.service.ts ConductPolicyVersionService.create (common/organization-tenant-guard.ts assertOrganizationAccessibleToActor: same-tenant leaf covered by the actor's DISCIPLINE_MANAGE_ROLES rows) [AUTHFIELD-CONDUCT-001]",
    },
  'disciplinary/dto/conduct-conflict-check.dto.ts::RecordConflictCheckDto.role':
    {
      declarationClass: 'NON_AUTHORITY_DOMAIN_VALUE',
      check:
        'disciplinary/conduct/conduct-conflict-check.service.ts ConductConflictCheckService.record (closed CONFLICT_CHECK_ROLES case-role enum, never an app role; the case school must be covered by the caller DISCIPLINE_MANAGE_ROLES rows, AUTHFIELD-CONDUCT-002)',
    },
  'disciplinary/dto/conduct-retention.dto.ts::AggregateQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'disciplinary/conduct/conduct-aggregate.service.ts learnerStatusCells (same-tenant organization + scopeCoversOrganization over resolveEvidenceScope)',
    },
  'disciplinary/dto/conduct-retention.dto.ts::ExecuteRetentionPlanDto.organization_id':
    {
      declarationClass: 'DISABLED_ROUTE_LEGACY',
      check:
        'disciplinary/conduct/conduct-retention.controller.ts executeRun always answers CONDUCT_RETENTION_CONCURRENCY_UNAVAILABLE before any read; conduct-retention-run.service.ts execute also requires scopeCoversOrganization over resolveEvidenceScope',
    },
  'domain-persistence/dto/domain-persistence-config.dto.ts::DomainPersistencePutTenantConfigDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'domain-persistence/tenant-config-version.service.ts resolveScope (scopeCoversOrganization over the actor scope, then same-tenant organization)',
    },
  'domain-persistence/dto/domain-persistence-config.dto.ts::DomainPersistenceSchoolCalendarQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'domain-persistence/school-calendar-read.helper.ts effectiveOn (scopeCoversOrganization over the actor scope, then same-tenant organization)',
    },
  'enrollments/learner-batch/dto/learner-batch-create.dto.ts::Feature96LearnerBatchCreateDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'enrollments/learner-batch/learner-batch-scope.helper.ts assertLearnerBatchAuthority (learnerBatchGrantScope: the live BP-LEARNER-ONBOARD-BATCH-001 school grants must cover the leaf)',
    },
  'enrollments/learner-batch/dto/learner-batch-options.dto.ts::LearnerBatchOptionsQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'enrollments/learner-batch/learner-batch-options-helper.ts readLearnerBatchOptions (assertLearnerBatchAuthority re-derives the live BP-LEARNER-ONBOARD-BATCH-001 grants and refuses a school outside them before any read; INV-AUTHZ-046)',
    },
  'export/dto/api-cohort-export.dto.ts::CohortExportRequestDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'export/cohort-export.service.ts CohortExportService.request (assertCohortExportCapability + scopeCoversOrganization over the actor scope)',
    },
  'files/dto/api-file-issuance.dto.ts::FileIssuanceSchoolScopeDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'files/api-file-issuance.helper.ts resolveFileLifecycleScope (only roles effective in exactly this leaf) + file-lifecycle-authority.helper.ts assertFileLifecycleAuthority (deny-by-default step capability over those roles and an operational same-tenant school)',
    },
  'files/dto/upload-url.dto.ts::RequestUploadUrlDto.organizationId': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'common/organization-tenant-guard.ts assertOrganizationAccessibleToActor (same-tenant organization covered by the uploader capability rows; called by files/files-upload.service.ts requestUploadUrl)',
  },
  'finance-collection/due-policy/finance-due-policy.dto.ts::FinanceDuePolicyCurrentQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'finance-collection/fee-policy/finance-collection-audit.helper.ts assertSchoolInScope (leaf must be one FinanceCollectionCapabilityGuard found the exact finance capability in); finance-due-policy.service.ts current',
    },
  'finance-collection/due-policy/finance-due-policy.dto.ts::FinanceDuePolicyRecordDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'finance-collection/fee-policy/finance-collection-audit.helper.ts assertSchoolInScope (leaf must be one FinanceCollectionCapabilityGuard found the exact finance capability in); finance-due-policy.service.ts record',
    },
  'finance-collection/fee-policy/finance-fee-item.dto.ts::FinanceFeeItemCreateDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'finance-collection/fee-policy/finance-collection-audit.helper.ts assertSchoolInScope (leaf must be one FinanceCollectionCapabilityGuard found the exact finance capability in); finance-fee-item.service.ts create',
    },
  'finance-collection/fee-policy/finance-fee-item.dto.ts::FinanceFeeItemListQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'finance-collection/fee-policy/finance-fee-item-rules.helper.ts listFeeItems (the leaf filters the capability-guard school set; outside it nothing is read)',
    },
  'finance-collection/fee-policy/finance-fee-item.dto.ts::FinanceFeeItemSupersedeDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'finance-collection/fee-policy/finance-collection-audit.helper.ts assertSchoolInScope (leaf must be one FinanceCollectionCapabilityGuard found the exact finance capability in); finance-fee-item.service.ts supersede',
    },
  'finance-collection/ledger/dto/ledger-read-model.dto.ts::FinanceLedgerReconciliationQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'finance-collection/ledger/ledger-read-model.helper.ts reconcileByCurrency (leaf must be in the capability-guard school set, else 404)',
    },
  'finance/dto/provider-money-messages-identity.dto.ts::ProviderOperationBaseDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'finance/provider-money-messages-identity.helper.ts assertCapabilityInSchool (scopeCoversOrganization + capability from roles effective in exactly this leaf)',
    },
  'finance/dto/provider-money-messages-identity.dto.ts::ProviderOperationListQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'finance/provider-money-messages-identity.helper.ts assertCapabilityInSchool (finance.operation.read at exactly this leaf; provider-operations-read.service.ts list)',
    },
  'finance/dto/restricted-fund-allocation.dto.ts::RestrictedFundAllocationCorrectionDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni/alumni-onboarding-events-contribution.helper.ts resolveStaffActor (scopeCoversOrganization over the RolesGuard-authorized scope, then per-leaf capabilities; finance/restricted-fund-allocations.controller.ts correct)',
    },
  'finance/dto/restricted-fund-allocation.dto.ts::RestrictedFundAllocationCreateDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'alumni/alumni-onboarding-events-contribution.helper.ts resolveStaffActor (scopeCoversOrganization over the RolesGuard-authorized scope; finance/restricted-fund-allocations.controller.ts allocate)',
    },
  'identity/dto/identity-account.dto.ts::IdentityContextSelectDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        "identity/identity-contexts.helper.ts selectContext (the leaf must match one of the caller's own live role-row contexts read fresh in identity-account.service.ts selectContext; otherwise contextDenied)",
    },
  'identity/dto/identity-invitation.dto.ts::IdentityInvitationIssueDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'identity/identity-invitation-issue.helper.ts issueIdentityInvitation (scopeCoversOrganization over the RolesGuard-authorized scope, else 403)',
    },
  'institution-model/dto/institution-model.dto.ts::SchoolScopedDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'institution-model/institution-model-capability.guard.ts InstitutionModelCapabilityGuard (holdsCapability for the route capability at exactly this leaf)',
    },
  // Wiring wave a2, the academic programme school selector.
  // Ledger BM-158; review merge-receipts/verifier-wave-a2-list-entries.json;
  // supervisor ruling 2026-12-23, owner confirms before main.
  'institution-rules/dto/academic-programme.dto.ts::AcademicProgrammeSchoolDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'institution-rules/institution-rules-scope.helper.ts rulesContextOf (draft and reads: leaf must be one InstitutionRulesCapabilityGuard granted; else 404); publish: academic-programme.service.ts draft found by tenant + leaf, then the school-named approver for that leaf on the writing transaction',
    },
  'institution-rules/dto/institution-rules-common.dto.ts::InstitutionRulesLeafDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'institution-rules/institution-rules-scope.helper.ts rulesContextOf (leaf must be one InstitutionRulesCapabilityGuard leavesGrantingRule found the exact capability at; else 404)',
    },
  'integrations/dto/lms-video-provider.dto.ts::LmsVideoProviderProfileQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        "integrations/lms-video-provider.helper.ts admitLmsVideoCapability (the leaf only filters the caller's own user_roles rows; capability from roles at that leaf; the handler reads the guard-derived actor, never the query)",
    },
  'integrations/dto/webhook-subscription.dto.ts::WebhookScopeQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'auth/authorization-snapshot.helper.ts assertSnapshotCoversNamedOrganizations (RolesGuard on WEBHOOK_ROUTE_GUARDS: the top-level organization_id must be a leaf the rows authorizing the route cover) + webhook-capability.guard.ts WebhookCapabilityGuard (deny-all grant source)',
    },
  'integrations/integrations-capability-status.helper.ts::ProviderCustodyReconciliationParamDto.tenantId':
    {
      declarationClass: 'UNREAD_LEGACY_INPUT',
      check:
        'integrations/integrations-country-config.controller.ts IntegrationsCountryConfigController.reconciliation (the path tenantId is validated but never read; the tenant comes from req.user)',
    },
  'it-support/devices/dto/ict-devices.dto.ts::IctDeviceRegisterDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'it-support/devices/ict-devices-scope.helper.ts requireWritableLeaf (leaf must be one resolveIctLeaves grants the operation capability at, and same-tenant)',
    },
  'it-support/services/ict-services.dto.ts::IctServiceCreateDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'it-support/services/ict-services.helper.ts requireGrantedLeaf (leaf must be one IctAdminCapabilityGuard granted the admin capability at)',
    },
  'library/dto/library-allocation-reservation.dto.ts::LibraryReservationPolicyPublishDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'library/library-reservation-policy.helper.ts publishLibraryReservationPolicy (assertScopeCoversOrganization over resolveLibraryActorScope)',
    },
  'library/dto/library-copy.dto.ts::RegisterLibraryCopyDto.organization_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'library/library-organization-scope.helper.ts assertLibraryBookOrganization (assertScopeCoversOrganization over resolveLibraryActorScope admin/librarian capability rows); library-copies.service.ts registerCopy',
  },
  'library/dto/library-fine-appeal.dto.ts::PublishFinePolicyDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'library/library-fine-policy.helper.ts (assertScopeCoversOrganization over resolveLibraryActorScope; library-fine-appeals.service.ts publishPolicy)',
    },
  'library/dto/library-licence.dto.ts::RegisterLibraryLicenceDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'library/library-organization-scope.helper.ts assertLibraryBookOrganization (assertScopeCoversOrganization over resolveLibraryActorScope admin/librarian capability rows); library-licences.service.ts registerLicence',
    },
  'library/dto/library-title.dto.ts::CreateLibraryTitleDto.organization_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'library/library-organization-scope.helper.ts assertLibraryBookOrganization (assertScopeCoversOrganization over resolveLibraryActorScope admin/librarian capability rows); library-titles.service.ts createTitle',
  },
  'lms/dto/lms-content.dto.ts::LmsContentPolicyQueryDto.organization_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'lms/lms-content-policy.service.ts LmsContentPolicyService.assertSchool (scopeCoversOrganization over the RolesGuard-authorized scope + same-tenant organization; current)',
  },
  'lms/dto/lms-content.dto.ts::LmsContentPolicySignDto.organization_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'lms/lms-content-policy.service.ts LmsContentPolicyService.assertSchool (scopeCoversOrganization + same-tenant organization; sign)',
  },
  'lms/dto/lms-discussion-unlocking.dto.ts::LmsUnlockingGraphDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'lms/lms-discussion-unlocking.helper.ts assertLmsSchoolInScope (leaf must be one LmsCapabilityGuard granted the route capability at; else 404)',
    },
  'lms/dto/lms-discussion-unlocking.dto.ts::LmsUnlockingOverrideDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'lms/lms-discussion-unlocking.helper.ts assertLmsSchoolInScope (leaf must be one LmsCapabilityGuard granted the route capability at; else 404)',
    },
  'lms/dto/lms-discussion-unlocking.dto.ts::LmsUnlockingStateQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'lms/lms-discussion-unlocking.helper.ts assertLmsSchoolInScope (leaf must be one LmsCapabilityGuard granted the route capability at; else 404)',
    },
  'lms/dto/lms-offline-content.dto.ts::LmsOfflinePrintDto.organization_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'lms/lms-offline-media.service.ts LmsOfflineMediaService.requireMaterial (material at tenant + leaf and capability.has(tenant, leaf, actor, capability) at exactly this leaf before any read)',
  },
  'lms/dto/lms-offline-content.dto.ts::LmsOfflineSchoolQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'lms/lms-offline-claims.service.ts claims, lms-offline-quiz.service.ts offlinePackage, lms-offline-media.service.ts representations (capability.has(tenant, leaf, actor, capability) at exactly this leaf before any read)',
    },
  'lms/dto/lms-offline-experience.dto.ts::LmsOfflinePreloadAuthorizeDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'lms/lms-offline-preload.service.ts LmsOfflinePreloadService.write (material at tenant + leaf and capability.has(tenant, leaf, actor, capability) at exactly this leaf before any read)',
    },
  'lms/dto/lms-offline-manifest.dto.ts::LmsOfflineManifestQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'lms/lms-offline-manifest.service.ts LmsOfflineManifestService.list (capability.has(tenant, leaf, actor, capability) at exactly this leaf before any read)',
    },
  'lms/dto/lms-unlocking-read.dto.ts::LmsUnlockingOverrideHistoryQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'lms/lms-discussion-unlocking.helper.ts assertLmsSchoolInScope (leaf must be one LmsCapabilityGuard granted the route capability at; else 404)',
    },
  'lms/dto/lms-unlocking-read.dto.ts::LmsUnlockingPrerequisitesQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'lms/lms-discussion-unlocking.helper.ts assertLmsSchoolInScope (leaf must be one LmsCapabilityGuard granted the route capability at; else 404)',
    },
  'lms/video-participation/lms-video-participation.dto.ts::LmsVideoParticipationQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'integrations/lms-video-provider.helper.ts admitLmsVideoCapability (the leaf only filters the caller own role rows; the service reads the guard-derived actor.organizationId)',
    },
  'locale-policy/dto/locale-policy-common.dto.ts::LocalePolicyListQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'locale-policy/locale-policy-request.ts assertSchoolInScope (leaf must be one LocalePolicyCapabilityGuard found the exact capability in; uniform not-found); locale-policy-level-structure.service.ts / locale-policy-subject.service.ts list',
    },
  'locale-policy/dto/locale-policy-common.dto.ts::LocalePolicySchoolQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'locale-policy/locale-policy-request.ts assertSchoolInScope (leaf must be one LocalePolicyCapabilityGuard found the exact capability in; uniform not-found); subject/level-structure supersede, archive, get and locale-policy-erasure.service.ts read/approve/execute',
    },
  // Wiring wave a2, the jurisdiction and legal hold selectors of unmounted DTOs.
  // Ledger BM-158; review merge-receipts/verifier-wave-a2-list-entries.json;
  // supervisor ruling 2026-12-23, owner confirms before main.
  'locale-policy/dto/locale-policy-jurisdiction-lifecycle.dto.ts::LocalePolicyApproveJurisdictionDto.tenant_id':
    {
      declarationClass: 'PLATFORM_OPERATOR_TARGET',
      check:
        'locale-policy/locale-policy-jurisdiction-lifecycle.service.ts LocalePolicyJurisdictionLifecycleService.publish asks CONTROL_PLANE_AUTHORITY mayApprove, which answers false to everyone today, then uses the tenant id AS GIVEN; no route mounts this DTO (the controller returns with the platform operator authority piece). GATE: before that port is bound, the service must verify the tenant exists and may be acted on, with a re-check',
    },
  'locale-policy/dto/locale-policy-jurisdiction-lifecycle.dto.ts::LocalePolicyDraftJurisdictionDto.tenant_id':
    {
      declarationClass: 'PLATFORM_OPERATOR_TARGET',
      check:
        'locale-policy/locale-policy-jurisdiction-lifecycle.service.ts LocalePolicyJurisdictionLifecycleService.draft asks CONTROL_PLANE_AUTHORITY mayDraft, which answers false to everyone today, then uses the tenant id AS GIVEN; no route mounts this DTO (the controller returns with the platform operator authority piece). GATE: before that port is bound, the service must verify the tenant exists and may be acted on, with a re-check',
    },
  'locale-policy/dto/locale-policy-jurisdiction-lifecycle.dto.ts::LocalePolicyJurisdictionPageQueryDto.tenant_id':
    {
      declarationClass: 'PLATFORM_OPERATOR_TARGET',
      check:
        'locale-policy/locale-policy-jurisdiction-lifecycle.service.ts LocalePolicyJurisdictionLifecycleService.listDrafts asks CONTROL_PLANE_AUTHORITY mayDraft or mayApprove (requireReader, also in listPublished), which answer false to everyone today, then uses the tenant id AS GIVEN; no route mounts this DTO (the controller returns with the platform operator authority piece). GATE: before that port is bound, the service must verify the tenant exists and may be acted on, with a re-check',
    },
  'locale-policy/dto/locale-policy-legal-hold.dto.ts::LocalePolicyDraftLegalHoldDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'locale-policy/locale-policy-legal-hold.service.ts LocalePolicyLegalHoldService.draft runs assertSchoolInScope on the leaf and predicates tenant + leaf; no route mounts this DTO (legal hold is not wired: no registered requirement, ledger BM-078)',
    },
  'locale-policy/dto/locale-policy-legal-hold.dto.ts::LocalePolicyLegalHoldPageQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'locale-policy/locale-policy-legal-hold.service.ts LocalePolicyLegalHoldService.listDrafts runs assertSchoolInScope on the leaf through scoped (tenant + leaf), as list does; no route mounts this DTO (legal hold is not wired: no registered requirement, ledger BM-078)',
    },
  'locale-policy/dto/locale-policy-level-structure.dto.ts::LocalePolicyCreateLevelStructureDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'locale-policy/locale-policy-request.ts assertSchoolInScope (leaf must be one LocalePolicyCapabilityGuard found the exact capability in; uniform not-found); locale-policy-level-structure.service.ts create',
    },
  'locale-policy/dto/locale-policy-rights.dto.ts::LocalePolicyOpenRightsCaseDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'locale-policy/locale-policy-rights-intake.service.ts LocalePolicyRightsIntakeService.open (a same-tenant school only, else a neutral receipt; the case grants nothing: the requester authority is verified against the subject at that school and the receipt is identity-opaque)',
    },
  'locale-policy/dto/locale-policy-subject.dto.ts::LocalePolicyCreateSubjectDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'locale-policy/locale-policy-request.ts assertSchoolInScope (leaf must be one LocalePolicyCapabilityGuard found the exact capability in; uniform not-found); locale-policy-subject.service.ts create',
    },
  'maintenance/dto/maintenance.dto.ts::CreateMaintenanceRequestDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'maintenance/maintenance-scope.helper.ts resolveMaintenanceOrganizationId (same-tenant organization + scopeCoversOrganization over the MAINTENANCE_REPORT_ROLES scope)',
    },
  'misc/dto/misc-admin.dto.ts::ContractOverrideTargetQueryDto.tenantId': {
    declarationClass: 'PLATFORM_OPERATOR_TARGET',
    check:
      'auth/roles.guard.ts crossTenantTargetProven (a declared query resource target is honoured only for a null-tenant global PLATFORM_ADMIN row) + misc/misc-contract-overrides.service.ts update/remove (every read, update and delete predicated on { id, tenant_id }; a foreign-tenant row is a 404)',
  },
  'offline/offline-lms-gate.helper.ts::LmsOfflinePackDownloadDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'offline/offline-lms-gate.helper.ts OfflineLmsPackGate.write (pack manifest school must equal the leaf and capability.has(tenant, leaf, actor, capability) at exactly this leaf before any read; replay bound to the caller lease)',
    },
  'offline/offline-lms-gate.helper.ts::LmsOfflinePackListQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'offline/offline-lms-gate.helper.ts OfflineLmsPackGate.assertSchoolGrant (capability.has(tenant, leaf, actor, capability) at exactly this leaf before any read)',
    },
  'organization/dto/organization-authority.dto.ts::InstitutionModelLeafPageQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'common/capabilities/institution-model-authority.capabilities.ts assertLeafAuthority (non-group same-tenant leaf + exact-leaf role grant + current assignment where gated); organization-staff-assignments.service.ts list, organization-communication-compositions.service.ts audience',
    },
  'organization/dto/organization-authority.dto.ts::InstitutionModelLeafScopedDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'common/capabilities/institution-model-authority.capabilities.ts assertLeafAuthority (non-group same-tenant leaf + exact-leaf role grant + current assignment where gated); every organization staff-assignment, composition and merchant-binding write',
    },
  'organization/dto/organization-authority.dto.ts::InstitutionModelOptionalLeafPageQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'common/capabilities/institution-model-authority.capabilities.ts authorizedLeafIds (the leaf only narrows the leaves the caller holds an exact grant on; merchant-bindings list, network-reports report)',
    },
  'platform/dto/review-transfer-request.dto.ts::ReviewTransferRequestDto.tenant_id':
    {
      declarationClass: 'PLATFORM_OPERATOR_TARGET',
      check:
        'auth/roles.guard.ts crossTenantTargetProven (a declared body resource target is honoured only for a null-tenant global PLATFORM_ADMIN row) + platform/platform-transfers.service.ts reviewTransferRequest (lookup predicated on { id, tenant_id }; a foreign-tenant request is a 404 and no transition opens)',
    },
  'privacy-rights/dto/privacy-restriction.dto.ts::PrivacyApplyRestrictionDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'privacy-rights/privacy-rights-scope.helper.ts filingOrganization (scopeCoversOrganization over the actor scope, else 404; processing-restriction.service.ts apply)',
    },
  'privacy-rights/dto/privacy-rights-case.dto.ts::PrivacyOpenRightsCaseDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'privacy-rights/privacy-rights-scope.helper.ts filingOrganization (scopeCoversOrganization over the actor scope, else 404; rights-case-intake.service.ts open)',
    },
  'queues/dto/provider-webhook-delivery.dto.ts::WebhookDeliveryHistoryQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'auth/authorization-snapshot.helper.ts assertSnapshotCoversNamedOrganizations (RolesGuard on WEBHOOK_ROUTE_GUARDS: top-level organization_id must be covered by the rows authorizing the route) + queues/provider-webhook-delivery.service.ts subscription (tenant + leaf + id)',
    },
  'queues/dto/provider-webhook-delivery.dto.ts::WebhookReplayDeliveriesDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'auth/authorization-snapshot.helper.ts assertSnapshotCoversNamedOrganizations (RolesGuard on WEBHOOK_ROUTE_GUARDS) + queues/provider-webhook-delivery.service.ts subscription (tenant + leaf + id) and deliveries predicated on tenant + leaf',
    },
  'record-boundaries/messages/dto/record-boundaries-messages-send.dto.ts::RecordBoundariesMessageDirectSendDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'record-boundaries/messages/record-boundaries-message-direct.service.ts send (scopeCoversOrganization over resolveMessageSenderScope)',
    },
  'record-boundaries/transfers/dto/transfer-request.dto.ts::RecordBoundariesTransferCreateRequestDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'record-boundaries/transfers/transfer-access.helper.ts assertLeafAuthority (the caller must hold the transfer-request authority at exactly this leaf; transfers.service.ts request)',
    },
  'recruitment/recruitment-policy.dto.ts::CreateRecruitmentPolicyDraftDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'recruitment/recruitment-requisition-model.helper.ts assertSchoolInScope (scopeCoversOrganization over the recruitment actor scope; recruitment-policies.service.ts createDraft)',
    },
  'recruitment/recruitment-policy.dto.ts::ListRecruitmentPoliciesQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'recruitment/recruitment-requisition-model.helper.ts assertSchoolInScope (recruitment-policies.service.ts list)',
    },
  'recruitment/recruitment-requisition.dto.ts::CreateRecruitmentRequisitionDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'recruitment/recruitment-requisition-write.helper.ts createDraftRow (assertSchoolInScope over the recruitment actor scope before the insert)',
    },
  'security-ops/dto/security-operations.dto.ts::SecurityOpsIncidentActorDto.role':
    {
      declarationClass: 'ADMIN_GRANT_TARGET',
      check:
        "security-ops/security-incident-actors.service.ts SecurityIncidentActorsService.change (closed incident case-role enum handler/reviewer, never an app role; security.incident.review capability, incident and principal must both be in the actor's own school)",
    },
  'settings/dto/locale-policy.dto.ts::LocalePolicyViewQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'locale-policy/locale-policy-request.ts assertSchoolInScope (capability-guard school set; settings/locale-policy.controller.ts view)',
    },
  'staff/dto/employment-case-role.dto.ts::EmploymentCaseRoleAssignDto.role': {
    declarationClass: 'ADMIN_GRANT_TARGET',
    check:
      'staff/employment-case-role.service.ts EmploymentCaseRoleService.assignInTransaction (closed EMPLOYMENT_CASE_ROLES case-role enum, never an app role; complaint read under requiredOrganizationRecordScopeWhere, deciderAuthorityCurrent employment.case.assign at the complaint school, self/party conflicts refused)',
  },
  'staff/dto/employment-policy.dto.ts::CreateEmploymentPolicyDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'staff/employment-policy.service.ts EmploymentPolicyService.publish (assertScopeCoversOrganization over the RolesGuard-authorized scope + same-tenant organization)',
    },
  'staff/dto/employment-relationships.dto.ts::EmploymentRelationshipsCreateDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'staff/employment-relationships.helper.ts loadLeafStaff (scopeCoversOrganization, staff row read at tenant + leaf; employment-relationships-terms.service.ts createIn)',
    },
  'staff/dto/employment-relationships.dto.ts::EmploymentRelationshipsLinkageDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'staff/employment-relationships-linkage.service.ts recordIn (scopeCoversOrganization over the actor scope; TENANT linkage needs a tenant-wide scope)',
    },
  'staff/dto/employment-relationships.dto.ts::EmploymentRelationshipsLinkageReviewQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'staff/employment-relationships-duplicates.service.ts possibleDuplicates / listLinkages (scopeCoversOrganization over the actor scope, else 404)',
    },
  'staff/dto/payroll-runs-read.dto.ts::PayrollRunListQueryDto.organizationId': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'staff/payroll/payroll-run-read.service.ts list (the leaf only narrows payrollReadScope, the PayrollCapabilityGuard capability school set)',
  },
  'staff/dto/payroll.dto.ts::PayrollRunCreateDto.organizationId': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'staff/payroll/payroll-run.service.ts createRun (scopeCoversOrganization over the PayrollCapabilityGuard capability scope, else 403)',
  },
  'staff/work-leave/dto/work-leave-assessment.dto.ts::WorkLeavePublishCriteriaDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'staff/work-leave/work-leave-access.helper.ts requireGrant + assertRecordInScope (capability scope for assessment-criteria publish must cover the leaf; work-leave-assessment.helper.ts publishCriteria)',
    },
  'staff/work-leave/dto/work-leave-leave.dto.ts::WorkLeavePublishLeavePolicyDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'staff/work-leave/work-leave-access.helper.ts requireGrant + assertRecordInScope (leave-policy publish capability scope must cover the leaf; work-leave-leave-policy.helper.ts publishLeavePolicy)',
    },
  'subscriptions/lifecycle/dto/saas-lifecycle.dto.ts::SaasLifecycleReconcileDto.effect_id':
    {
      declarationClass: 'SERVER_RECORD_MATCH',
      check:
        'subscriptions/lifecycle/saas-collection.service.ts SaasCollectionService.reconcile (effect_id must equal the stored collection intent effect_id, else SUBSCRIPTION_EFFECT_MISMATCH; PLATFORM_ADMIN-only route; it never selects or grants)',
    },
  'sync/dto/native-offline-journeys.dto.ts::NativeOfflineJourneysIntentScopeQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'sync/native-offline-journeys.helper.ts NativeOfflineJourneysHelper.assertSchoolScope (operational same-tenant school + a role row at that leaf or tenant level) behind auth/authorization-snapshot.helper.ts assertSnapshotCoversNamedOrganizations (RolesGuard SYNC_WRITE_ROLES); readStatus reads only the caller-owned intent',
    },
  'sync/dto/native-offline-journeys.dto.ts::NativeOfflineJourneysRegisterIntentDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'sync/native-offline-journeys.helper.ts NativeOfflineJourneysHelper.assertSchoolScope (operational same-tenant school + a role row at that leaf or tenant level) behind auth/authorization-snapshot.helper.ts assertSnapshotCoversNamedOrganizations (RolesGuard SYNC_WRITE_ROLES)',
    },
  'sync/dto/offline-pack-request.dto.ts::OfflinePackRequestDto.school_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'sync/sync-helper.service.ts SyncHelperService.resolvePullScope (same-tenant organization + scopeCoversOrganization over the actor role scope; the pack is read at that one leaf)',
  },
  'sync/dto/sync-dataset-preload.dto.ts::SyncDatasetPreloadQueryDto.school_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'sync/sync-dataset-preload.helper.ts resolveSchoolRelationship (same-tenant school + OFFLINE_PRELOAD_ROLES effective at that leaf; none refuses 403/SCOPE_REVOKED in sync-dataset-preload-page.helper.ts, which sync-dataset-preload.service.ts preload delegates to)',
    },
  'sync/dto/sync-lease-renew.dto.ts::SyncLeaseRenewDto.school_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'sync/sync-dataset-preload.helper.ts resolveSchoolRelationship (sync-dataset-preload.service.ts renewLease; the lease is renewed only for the caller partition at that leaf)',
  },
  'sync/dto/sync-operation-record.dto.ts::SyncOperationAuthorityTupleDto.roles':
    {
      declarationClass: 'SERVER_RECORD_MATCH',
      check:
        'sync/sync-operation-authority.helper.ts compareCapturedAuthority (the captured roles must equal the caller live role set at that school; the tuple never grants, it can only refuse as CHANGED_AUTHORITY)',
    },
  'sync/dto/sync-operation-record.dto.ts::SyncOperationAuthorityTupleDto.school_id':
    {
      declarationClass: 'SERVER_RECORD_MATCH',
      check:
        'sync/sync-operation-authority.helper.ts compareCapturedAuthority (same-tenant school with a live caller role there, else CHANGED_AUTHORITY; never grants)',
    },
  'sync/dto/typed-operation.dto.ts::TypedOfflineOperationIntakeDto.school_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'sync/typed-operation-intake.service.ts TypedOperationIntakeService.resolveScope (schoolInRoleScope over the RolesGuard-authorized role scope + same-tenant organization)',
  },
  'tertiary-attendance/dto/capture-record.dto.ts::TertiaryAttendanceCaptureCorrectionDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tertiary-attendance/tertiary-attendance-capture-flow.helper.ts captureScope (assertScopeCoversOrganization over the RolesGuard-authorized scope; every store read/write is predicated on tenant + leaf)',
    },
  'tertiary-attendance/dto/capture-record.dto.ts::TertiaryAttendanceCaptureRecordDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tertiary-attendance/tertiary-attendance-capture-flow.helper.ts captureScope (assertScopeCoversOrganization over the RolesGuard-authorized scope; every store read/write is predicated on tenant + leaf)',
    },
  'tertiary-attendance/dto/capture-remark.dto.ts::TertiaryAttendanceCaptureRemarkDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tertiary-attendance/tertiary-attendance-capture-flow.helper.ts captureScope (assertScopeCoversOrganization over the RolesGuard-authorized scope; every store read/write is predicated on tenant + leaf)',
    },
  'tertiary-attendance/dto/capture-signal.dto.ts::TertiaryAttendanceCaptureSignalDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tertiary-attendance/tertiary-attendance-capture-flow.helper.ts captureScope (assertScopeCoversOrganization over the RolesGuard-authorized scope; every store read/write is predicated on tenant + leaf)',
    },
  'tertiary-attendance/dto/evidence-biometric.dto.ts::TertiaryAttendanceBiometricEnrolmentDto.organization_id':
    {
      declarationClass: 'DISABLED_ROUTE_LEGACY',
      check:
        'tertiary-attendance/tertiary-attendance-evidence-flow.helper.ts assertBiometricActivation (route always refuses: no prerequisite is approved; the leaf is never read; evidenceScope must precede any activation)',
    },
  'tertiary-attendance/dto/evidence-biometric.dto.ts::TertiaryAttendanceBiometricMatchDto.organization_id':
    {
      declarationClass: 'DISABLED_ROUTE_LEGACY',
      check:
        'tertiary-attendance/tertiary-attendance-evidence-flow.helper.ts assertBiometricActivation (route always refuses: no prerequisite is approved; the leaf is never read; evidenceScope must precede any activation)',
    },
  'tertiary-attendance/dto/evidence-nfc.dto.ts::TertiaryAttendanceNfcBatchSubmitDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tertiary-attendance/tertiary-attendance-evidence-flow.helper.ts evidenceScope (scopeCoversOrganization over the RolesGuard-authorized role scope, else 404; store predicated on tenant + leaf)',
    },
  'tertiary-attendance/dto/evidence-nfc.dto.ts::TertiaryAttendanceNfcCardRevocationDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tertiary-attendance/tertiary-attendance-evidence-flow.helper.ts evidenceScope (scopeCoversOrganization over the RolesGuard-authorized role scope, else 404; store predicated on tenant + leaf)',
    },
  'tertiary-attendance/dto/evidence-qr.dto.ts::TertiaryAttendanceQrChallengeIssueDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tertiary-attendance/tertiary-attendance-evidence-flow.helper.ts evidenceScope (scopeCoversOrganization over the RolesGuard-authorized role scope, else 404; store predicated on tenant + leaf)',
    },
  'tertiary-attendance/dto/evidence-qr.dto.ts::TertiaryAttendanceQrResponseSubmitDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tertiary-attendance/tertiary-attendance-evidence-flow.helper.ts evidenceScope (scopeCoversOrganization over the RolesGuard-authorized role scope, else 404; store predicated on tenant + leaf)',
    },
  'tertiary-attendance/dto/session-batch.dto.ts::TertiaryAttendanceSessionBatchDraftDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tertiary-attendance/tertiary-attendance-sessions-flow.helper.ts tertiaryAttendanceActor (scopeCoversOrganization over the RolesGuard-authorized role scope, else 403; the actor scope is tenant + leaf)',
    },
  'tertiary-attendance/dto/session-batch.dto.ts::TertiaryAttendanceSessionBatchPublishDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tertiary-attendance/tertiary-attendance-sessions-flow.helper.ts tertiaryAttendanceActor (scopeCoversOrganization over the RolesGuard-authorized role scope, else 403; the actor scope is tenant + leaf)',
    },
  'tertiary-attendance/dto/session-correction.dto.ts::TertiaryAttendanceSessionCorrectionDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tertiary-attendance/tertiary-attendance-sessions-flow.helper.ts tertiaryAttendanceActor (scopeCoversOrganization over the RolesGuard-authorized role scope, else 403; the actor scope is tenant + leaf)',
    },
  'tertiary-attendance/dto/session-query.dto.ts::TertiaryAttendancePageQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tertiary-attendance/tertiary-attendance-sessions-flow.helper.ts tertiaryAttendanceActor (scopeCoversOrganization over the RolesGuard-authorized role scope, else 403; the actor scope is tenant + leaf); sessions list and roster',
    },
  'tertiary/dto/tertiary-base.dto.ts::TertiarySchoolDto.organization_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'tertiary/tertiary-scope.helper.ts resolveTertiaryCtx (scopeCoversOrganization over the RolesGuard-authorized role scope + same-tenant organization; every tertiary query carries scopeWhere)',
  },
  'tertiary/dto/tertiary-graduation.dto.ts::TertiaryCertificateVerificationQueryDto.organization_id':
    {
      declarationClass: 'NON_AUTHORITY_DOMAIN_VALUE',
      check:
        'tertiary/tertiary-certificate-verification.service.ts TertiaryCertificateVerificationService.verify (public issuer coordinates printed on the certificate: only locate a holder-presented 256-bit content hash and return the public-minimum verdict; they select no caller authority and unknown coordinates answer the same not_found body)',
    },
  'tertiary/dto/tertiary-graduation.dto.ts::TertiaryCertificateVerificationQueryDto.tenant_id':
    {
      declarationClass: 'NON_AUTHORITY_DOMAIN_VALUE',
      check:
        'tertiary/tertiary-certificate-verification.service.ts TertiaryCertificateVerificationService.verify (public issuer coordinates printed on the certificate: only locate a holder-presented 256-bit content hash and return the public-minimum verdict; they select no caller authority and unknown coordinates answer the same not_found body)',
    },
  'tvet/dto/placement-assessment.dto.ts::PlacementAssessmentSubmissionDto.role':
    {
      declarationClass: 'SERVER_RECORD_MATCH',
      check:
        'tvet/tvet-placement-capability.guard.ts assertPlacementCapability (the claimed assessor role is the grant query scope: placement.assessment.record must be granted to the actor in that role at the placement school; tvet-placement-assessment.helper.ts recordPlacementAssessment)',
    },
  'tvet/dto/tvet-competency-versions.dto.ts::TvetCompetencyApproveAccommodationDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tvet/competency/tvet-competency-scope.ts resolveTvetCompetencySchool (actor scope must cover the leaf + operationalSchoolExists in the tenant, else 404; capability grants are deny-all)',
    },
  'tvet/dto/tvet-competency-versions.dto.ts::TvetCompetencyAwardDecisionDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tvet/competency/tvet-competency-scope.ts resolveTvetCompetencySchool (actor scope must cover the leaf + operationalSchoolExists in the tenant, else 404; capability grants are deny-all)',
    },
  'tvet/dto/tvet-competency-versions.dto.ts::TvetCompetencyCreateProgrammeReferenceDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tvet/competency/tvet-competency-scope.ts resolveTvetCompetencySchool (actor scope must cover the leaf + operationalSchoolExists in the tenant, else 404; capability grants are deny-all)',
    },
  'tvet/dto/tvet-competency-versions.dto.ts::TvetCompetencyCreateUnitVersionDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tvet/competency/tvet-competency-scope.ts resolveTvetCompetencySchool (actor scope must cover the leaf + operationalSchoolExists in the tenant, else 404; capability grants are deny-all)',
    },
  'tvet/dto/tvet-competency-versions.dto.ts::TvetCompetencyOpenAttemptDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tvet/competency/tvet-competency-scope.ts resolveTvetCompetencySchool (actor scope must cover the leaf + operationalSchoolExists in the tenant, else 404; capability grants are deny-all)',
    },
  'tvet/dto/tvet-competency-versions.dto.ts::TvetCompetencyRecordOutcomeDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tvet/competency/tvet-competency-scope.ts resolveTvetCompetencySchool (actor scope must cover the leaf + operationalSchoolExists in the tenant, else 404; capability grants are deny-all)',
    },
  'tvet/dto/tvet-competency-versions.dto.ts::TvetCompetencySchoolQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tvet/competency/tvet-competency-scope.ts resolveTvetCompetencySchool (actor scope must cover the leaf + operationalSchoolExists in the tenant, else 404; capability grants are deny-all)',
    },
  'tvet/dto/tvet-governed-records.dto.ts::TvetGovernedDecisionDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tvet/competency/tvet-competency-scope.ts resolveTvetCompetencySchool (tvet-governed-producers.service.ts context: actor scope must cover the leaf + operationalSchoolExists in the tenant, else 404, before any read or write)',
    },
  'tvet/dto/tvet-governed-records.dto.ts::TvetGovernedQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'tvet/competency/tvet-competency-scope.ts resolveTvetCompetencySchool (tvet-governed-producers.service.ts context: actor scope must cover the leaf + operationalSchoolExists in the tenant, else 404, before any read)',
    },
  'university/dto/tertiary-academic-period.dto.ts::AcademicPeriodQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-academic-period-read.service.ts assertSchool (scopeCoversOrganization over universityAuthorizationContext role-row scope, else 403; queries predicated on tenant + leaf)',
    },
  'university/dto/tertiary-academic-period.dto.ts::CreateAcademicPeriodVersionDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-academic-period.service.ts createInTransaction (scopeCoversOrganization over universityAuthorizationContext role-row scope, else 403; same-tenant organization)',
    },
  'university/dto/tertiary-catalogue-publication.dto.ts::PublishCatalogueClosureDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-catalogue-publication.service.ts publishInTransaction (scopeCoversOrganization over universityAuthorizationContext role-row scope, else 403; same-tenant organization)',
    },
  'university/dto/tertiary-course-draft.dto.ts::CreateCourseDraftVersionDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-course-draft.service.ts createInTransaction (scopeCoversOrganization over universityAuthorizationContext role-row scope, else 403; same-tenant organization) + requireTertiaryCapability at the leaf',
    },
  'university/dto/tertiary-lecturer-workload.dto.ts::AssignLecturerDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-lecturer-assignment-common.helper.ts requireLecturerScope + requireTertiaryCapability at the leaf (university-lecturer-assignment.service.ts assignIn)',
    },
  'university/dto/tertiary-lecturer-workload.dto.ts::EndLecturerAssignmentDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-lecturer-assignment-common.helper.ts requireLecturerScope + requireTertiaryCapability at the leaf (university-lecturer-assignment-end.service.ts endIn)',
    },
  'university/dto/tertiary-lecturer-workload.dto.ts::LecturerWorkloadQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-lecturer-workload-read.service.ts project (scopeCoversOrganization over universityAuthorizationContext role-row scope, else 403) + requireTertiaryCapability at the leaf',
    },
  'university/dto/tertiary-offering-browse.dto.ts::BrowseOfferingsQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-learner-access.helper.ts resolveLearnerAccess (scopeCoversOrganization + self-learner or requireTertiaryCapability delegate at that leaf + learner row at tenant + leaf); university-offering-browse.service.ts browse',
    },
  'university/dto/tertiary-offering-publication.dto.ts::PublishOfferingDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-offering-publication.service.ts publishInTransaction (scopeCoversOrganization over universityAuthorizationContext role-row scope, else 403) + requireTertiaryCapability at the leaf',
    },
  'university/dto/tertiary-prerequisite-evaluation.dto.ts::EvaluatePrerequisitesDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-prerequisite-evaluation.service.ts evaluateIn (scopeCoversOrganization over universityAuthorizationContext role-row scope, else 403) + requireTertiaryCapability at the leaf',
    },
  'university/dto/tertiary-programme-draft.dto.ts::CreateProgrammeDraftVersionDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-programme-draft.service.ts createInTransaction (scopeCoversOrganization over universityAuthorizationContext role-row scope, else 403; same-tenant organization)',
    },
  'university/dto/tertiary-registration-draft.dto.ts::DraftScopeDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-learner-access.helper.ts resolveLearnerAccess (scopeCoversOrganization + self-learner or requireTertiaryCapability delegate at that leaf + learner row at tenant + leaf); university-registration-draft-read.service.ts read',
    },
  'university/dto/tertiary-section-allocation.dto.ts::AllocateSectionDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-section-allocation.service.ts allocateIn (scopeCoversOrganization over universityAuthorizationContext role-row scope, else 403; writes predicated on tenant + leaf)',
    },
  'university/dto/tertiary-waitlist.dto.ts::JoinWaitlistDto.organization_id': {
    declarationClass: 'SCHOOL_LEAF_SELECTOR',
    check:
      'university/university-waitlist.helper.ts requireWaitlistScope + requireTertiaryCapability at the leaf (university-waitlist-join.service.ts joinIn)',
  },
  'university/dto/tertiary-waitlist.dto.ts::OfferReleasedSeatDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-waitlist.helper.ts requireWaitlistScope + requireTertiaryCapability at the leaf (university-waitlist-offer.service.ts offerIn)',
    },
  'university/dto/tertiary-waitlist.dto.ts::RespondWaitlistOfferDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-waitlist.helper.ts requireWaitlistScope + offer read at tenant + leaf + resolveLearnerAccess (university-waitlist-response.service.ts respondIn)',
    },
  'university/dto/university-appointments.dto.ts::InstitutionModelAppointmentListQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-tertiary-scope.helper.ts requireTertiaryLeaf (leaf must be one resolveTertiaryLeafIds grants the operation on, else 404); university-appointments.service.ts list',
    },
  'university/dto/university-appointments.dto.ts::InstitutionModelAppointmentRecordDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-tertiary-scope.helper.ts requireTertiaryLeaf (leaf must be one resolveTertiaryLeafIds grants the operation on, else 404); university-appointments.service.ts record',
    },
  'university/dto/university-exam-conflict.dto.ts::DeclareExamConflictDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-exam-conflicts.service.ts declareConflict (assertScopeCoversOrganization over the role-row scope + same-tenant organization)',
    },
  'university/dto/university-professional-registration.dto.ts::InstitutionModelRegistrationCaseCreateDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-tertiary-scope.helper.ts requireTertiaryLeaf (leaf must be one resolveTertiaryLeafIds grants the operation on, else 404); university-professional-registration.service.ts createCase',
    },
  'university/dto/university-research-calendar.dto.ts::RecordSchoolTimePolicyDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-research-time-policy.service.ts recordPolicy (assertScopeCoversOrganization over the role-row scope + same-tenant organization)',
    },
  'university/dto/university-research-reminders.dto.ts::RecordReminderConsentDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'university/university-research-reminder-rule.service.ts recordConsent (assertScopeCoversOrganization over the role-row scope)',
    },
  'university/dto/university-research-supervisor.dto.ts::AssignSupervisorDto.role':
    {
      declarationClass: 'ADMIN_GRANT_TARGET',
      check:
        'university/university-research-supervisor.service.ts assign (closed SUPERVISOR_ROLES case-role enum, never an app role; project loaded for the caller and RESEARCH_CAPABILITY.SUPERVISOR_ASSIGN required at the project school)',
    },
  'ux-journeys/dto/ux-journeys-support-handoff.dto.ts::UxJourneysCreateSupportHandoffDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'common/ux-journeys/support-handoff.policy.ts decideHandoffCreate (the leaf must equal the one leaf the support.handoff.create grant names; then same-tenant organization in ux-journeys/support-handoffs.service.ts create)',
    },
  'ux-journeys/dto/ux-journeys-support-handoff.dto.ts::UxJourneysSupportHandoffListQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'ux-journeys/support-handoffs.service.ts list (the leaf must equal the support.handoff.read granted leaf, else cross_scope refusal)',
    },
  'workflow-contract/dto/workflow-outcome-admission.dto.ts::WorkflowAdmissionsQueryDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'workflow-contract/workflow-admission-record.helper.ts workflowAdmissionSchool (assertScopeCoversOrganization over the RolesGuard role scope + same-tenant organization)',
    },
  'workflow-contract/dto/workflow-outcome-admission.dto.ts::WorkflowEntryAdmissionDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'workflow-contract/workflow-admission-record.helper.ts workflowAdmissionSchool (workflow-admission.service.ts evaluateEntry)',
    },
  'workflow-contract/dto/workflow-outcome-admission.dto.ts::WorkflowOutcomeDeclarationDto.organization_id':
    {
      declarationClass: 'SCHOOL_LEAF_SELECTOR',
      check:
        'workflow-contract/workflow-admission-record.helper.ts workflowAdmissionSchool (workflow-admission.service.ts evaluateDeclaration)',
    },
};

export function isDeclaredAuthorityInput(propertyId: string): boolean {
  return Object.prototype.hasOwnProperty.call(
    AUTHORITY_FIELD_DECLARATION_EXCEPTIONS,
    propertyId,
  );
}
