import {
  RECORD_BOUNDARY_GRANTS,
  RECORD_BOUNDARY_OPERATIONS,
  RECORD_BOUNDARY_PROFILE_DENIED,
  type RecordBoundaryOperation,
} from '../../common/capabilities/record-boundaries.capabilities';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
  type ActorRoleRow,
  type UserRoleScopeReader,
} from '../../common/organization-scope.helper';
import {
  assertOperationApproved,
  scopeNamesLeaf,
  type RecordBoundaryDb,
} from '../record-boundary-common.helper';

/**
 * BP-TRANSFER-INTERNAL-001 (FR-035, FR-036) access rules.
 *
 * Internal transfer is list C in FIRST_SCHOOL_PORTAL_V1 (Release Status C7,
 * profile 3C: disabled). The profile check is the first statement of every
 * transfer service method, before any read. Grants are empty until
 * OWNER-GRANT-001 is decided. Both are deny-by-default.
 */

export const TRANSFER_OPS = {
  REQUEST: RECORD_BOUNDARY_OPERATIONS.TRANSFER_REQUEST,
  SOURCE_DECIDE: RECORD_BOUNDARY_OPERATIONS.TRANSFER_SOURCE_DECIDE,
  DESTINATION_DECIDE: RECORD_BOUNDARY_OPERATIONS.TRANSFER_DESTINATION_DECIDE,
  READ: RECORD_BOUNDARY_OPERATIONS.TRANSFER_READ,
} as const;

/** True only when the active release profile admits the transfer operation. */
export function isTransferInternalApproved(
  operation: RecordBoundaryOperation,
): boolean {
  return !RECORD_BOUNDARY_PROFILE_DENIED.has(operation);
}

/** Refuse a transfer operation the release profile keeps off. */
export function assertTransferApproved(operation: RecordBoundaryOperation): void {
  assertOperationApproved(
    isTransferInternalApproved(operation),
    ErrorCode.TRANSFER_INTERNAL_NOT_APPROVED,
    'Internal transfer is not enabled for this school',
  );
}

/** The caller's complete role rows, read once per decision. */
export function resolveTransferRoleRows(
  prisma: UserRoleScopeReader,
  tenantId: string,
  actorId: string,
): Promise<ActorRoleRow[]> {
  return resolveActorRoleRows(prisma, tenantId, actorId);
}

/**
 * True when a role row filed under exactly this leaf school grants the
 * operation. Rows are filtered by their OWN role before scope is collapsed, and a
 * tenant-wide row is never leaf authority (scopeNamesLeaf, FR-035).
 */
export function holdsLeafAuthority(
  rows: readonly ActorRoleRow[],
  operation: RecordBoundaryOperation,
  organizationId: string,
): boolean {
  const granted = roleRowsAuthorizingCapabilities(rows, [
    ...RECORD_BOUNDARY_GRANTS[operation],
  ]).filter((row) => (row.organization_id ?? null) !== null);
  return scopeNamesLeaf(scopeFromRoleRows(granted), organizationId);
}

/**
 * The leaf schools in which the caller holds any transfer operation. A transfer
 * read is predicated on these ids, so a caller with no transfer authority in
 * either school never learns that the record exists.
 */
export function transferLeafSchoolIds(
  rows: readonly ActorRoleRow[],
): string[] {
  const ids = new Set<string>();
  for (const operation of Object.values(TRANSFER_OPS)) {
    const granted = roleRowsAuthorizingCapabilities(rows, [
      ...RECORD_BOUNDARY_GRANTS[operation],
    ]);
    for (const row of granted) {
      if (row.organization_id) ids.add(row.organization_id);
    }
  }
  return [...ids];
}

export function assertLeafAuthority(
  rows: readonly ActorRoleRow[],
  operation: RecordBoundaryOperation,
  organizationId: string,
): void {
  if (!holdsLeafAuthority(rows, operation, organizationId)) {
    throw new DomainException(
      ErrorCode.TRANSFER_AUTHORITY_REQUIRED,
      'This decision needs the authority of that school itself',
    );
  }
}

/** The second decision must be made by a different person (FR-035). */
export function assertIndependentDecision(
  sourceDecidedBy: string | null,
  actorId: string,
): void {
  if (sourceDecidedBy !== null && sourceDecidedBy === actorId) {
    throw new DomainException(
      ErrorCode.TRANSFER_DECISION_NOT_INDEPENDENT,
      'The destination decision must be made by someone other than the source approver',
    );
  }
}

function destinationInvalid(): DomainException {
  return new DomainException(
    ErrorCode.TRANSFER_DESTINATION_INVALID,
    'The destination must be a different active school in the same school group',
  );
}

/**
 * Source and destination must be two distinct, active `school` leaves of the
 * same tenant under the same `group` root (ADR-006). A standalone school, a
 * group root, an inactive school or a school with children is refused.
 */
export async function assertSiblingLeafSchools(
  tx: RecordBoundaryDb,
  tenantId: string,
  sourceId: string,
  destinationId: string,
): Promise<void> {
  if (sourceId === destinationId) throw destinationInvalid();
  const schools = await tx.organizations.findMany({
    where: { tenant_id: tenantId, id: { in: [sourceId, destinationId] } },
    select: {
      id: true,
      type: true,
      is_active: true,
      parent_organization_id: true,
    },
    take: 2,
  });
  const source = schools.find((s) => s.id === sourceId);
  const destination = schools.find((s) => s.id === destinationId);
  if (!source || !destination) throw destinationInvalid();
  for (const school of [source, destination]) {
    if (school.type !== 'school' || school.is_active === false) {
      throw destinationInvalid();
    }
  }
  const parentId = source.parent_organization_id;
  if (!parentId || parentId !== destination.parent_organization_id) {
    throw destinationInvalid();
  }
  const parent = await tx.organizations.findFirst({
    where: { tenant_id: tenantId, id: parentId, type: 'group' },
    select: { id: true },
  });
  if (!parent) throw destinationInvalid();
  const children = await tx.organizations.count({
    where: {
      tenant_id: tenantId,
      parent_organization_id: { in: [sourceId, destinationId] },
    },
  });
  if (children > 0) throw destinationInvalid();
}
