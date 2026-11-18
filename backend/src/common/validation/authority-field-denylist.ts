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
};

export function isDeclaredAuthorityInput(propertyId: string): boolean {
  return Object.prototype.hasOwnProperty.call(
    AUTHORITY_FIELD_DECLARATION_EXCEPTIONS,
    propertyId,
  );
}
