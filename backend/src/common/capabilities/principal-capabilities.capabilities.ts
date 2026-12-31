/**
 * Principal capability vocabulary and authorization metadata (FEATURE-30).
 *
 * Operation ids are working labels until LB-09 assigns catalogue ids
 * (CAPABILITY-NAMES). A label, rank or wildcard never appears here: authority
 * is only an effective-dated grant that names one of these exact operations.
 * Every operation declares every condition explicitly (FR-005); an absent or
 * unknown condition value is treated as missing metadata and denies.
 */

/** The seven business paths that re-check authority at their own boundary (FR-003). */
export const AUTHORITY_PATHS = [
  'request',
  'replay',
  'event',
  'export',
  'file',
  'job',
  'provider_effect',
] as const;
export type AuthorityPath = (typeof AUTHORITY_PATHS)[number];

export type GrantScopeKind = 'SCHOOL' | 'TENANT';

export interface PrincipalOperationMetadata {
  operationId: string;
  /** SCHOOL ops need a leaf-school grant; TENANT ops need a tenant-wide grant. */
  scope: GrantScopeKind;
  relationship: 'NONE' | 'REQUIRED';
  purpose: 'NONE' | 'REQUIRED';
  time: 'GRANT_WINDOW';
  mfa: 'NONE' | 'REQUIRED';
  duty: 'NONE' | 'DISTINCT_PRINCIPAL';
  /** Whether a grant of this operation may be passed on by its holder. */
  delegable: boolean;
  /** Paths on which the operation may run; any other path denies. */
  paths: readonly AuthorityPath[];
}

const DIRECT_ONLY: readonly AuthorityPath[] = ['request'];

function op(
  operationId: string,
  overrides: Partial<PrincipalOperationMetadata> = {},
): PrincipalOperationMetadata {
  return {
    operationId,
    scope: 'SCHOOL',
    relationship: 'NONE',
    purpose: 'NONE',
    time: 'GRANT_WINDOW',
    mfa: 'REQUIRED',
    duty: 'NONE',
    delegable: true,
    paths: DIRECT_ONLY,
    ...overrides,
  };
}

/** Operations owned by this feature. Other features register theirs beside these. */
export const PRINCIPAL_CAPABILITY_OPERATIONS = {
  'access.grant.issue': op('access.grant.issue'),
  'access.grant.revoke': op('access.grant.revoke'),
  'access.grant.narrow': op('access.grant.narrow'),
  'access.grant.reinstate': op('access.grant.reinstate'),
  'access.grant.read': op('access.grant.read', { mfa: 'NONE' }),
  'access.custom_role.compose': op('access.custom_role.compose'),
  'access.exit.fence': op('access.exit.fence', {
    paths: ['request', 'job'],
  }),
  /** Reads the exit checklist (per-work-item states); a read, so no step-up. */
  'access.exit.read': op('access.exit.read', { mfa: 'NONE' }),
  'access.tenant_grant.issue': op('access.tenant_grant.issue', {
    scope: 'TENANT',
  }),
  'access.tenant_grant.revoke': op('access.tenant_grant.revoke', {
    scope: 'TENANT',
  }),
} as const satisfies Record<string, PrincipalOperationMetadata>;

export type PrincipalCapabilityOperation =
  keyof typeof PRINCIPAL_CAPABILITY_OPERATIONS;

export type GrantManagementAction = 'issue' | 'revoke' | 'narrow' | 'reinstate';

/**
 * The operation that authorizes managing a grant of each scope kind. A
 * tenant-wide grant needs tenant-wide authority; a school grant needs that
 * school's. Reinstating or narrowing a tenant grant is a tenant issue.
 */
export const GRANT_MANAGEMENT_OPERATION: Record<
  GrantScopeKind,
  Record<GrantManagementAction, PrincipalCapabilityOperation>
> = {
  SCHOOL: {
    issue: 'access.grant.issue',
    revoke: 'access.grant.revoke',
    narrow: 'access.grant.narrow',
    reinstate: 'access.grant.reinstate',
  },
  TENANT: {
    issue: 'access.tenant_grant.issue',
    revoke: 'access.tenant_grant.revoke',
    narrow: 'access.tenant_grant.issue',
    reinstate: 'access.tenant_grant.issue',
  },
};

/**
 * The metadata registry the policy reads. A lookup miss is a denial; it is a
 * plain record (not a Map) so a test can delete one entry or one condition and
 * watch the matching fixture flip (FR-006).
 */
export const PRINCIPAL_OPERATION_METADATA: Record<
  string,
  PrincipalOperationMetadata | undefined
> = {
  ...PRINCIPAL_CAPABILITY_OPERATIONS,
  'tertiary.accommodation.read': op('tertiary.accommodation.read'),
  'tertiary.accommodation.approve': op('tertiary.accommodation.approve'),
};

/**
 * Operations a profile has not admitted. Narrowing is revoke-and-reissue in V1
 * (O-30-1) and custom roles are post-V1 (C4); revoke is never disabled.
 */
export const PRINCIPAL_DISABLED_OPERATIONS: ReadonlySet<string> = new Set([
  'access.grant.narrow',
  'access.custom_role.compose',
]);

/**
 * Operations an exit fence keeps so authorized payslip access and indeterminate
 * payroll recovery survive the exit (FR-017). Working labels from feature 29.
 */
export const EXIT_PRESERVED_OPERATIONS: ReadonlySet<string> = new Set([
  'payroll.payslip.read-own',
  'payroll.recovery',
]);

/** Exit work items, each reported with its own state (FR-017). */
export const EXIT_WORK_ITEM_KINDS = [
  'GRANTS',
  'SESSIONS',
  'ASSETS',
  'HANDOVER',
  'RETENTION',
  'PAYROLL_RECOVERY',
] as const;
export type ExitWorkItemKind = (typeof EXIT_WORK_ITEM_KINDS)[number];
