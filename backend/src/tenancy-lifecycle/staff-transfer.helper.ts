import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  type ActorOrganizationScope,
  assertScopeCoversOrganization,
} from '../common/organization-scope.helper';
import { GROUP_ROOT_TYPE, loadTenantNode } from './school-move.helper';
import { bumpPrincipalAuthority } from './authority-generation-bump.helper';

export interface TransferStaff {
  id: string;
  user_id: string;
  profile_id: string | null;
}

/** FR-017: both school scopes, from the same route-authorizing role rows. */
export function assertBothSchoolScopes(
  scope: ActorOrganizationScope,
  sourceId: string,
  destinationId: string,
): void {
  assertScopeCoversOrganization(scope, sourceId, 'the source school');
  assertScopeCoversOrganization(scope, destinationId, 'the destination school');
}

/**
 * Both leaves exist in the caller's tenant (404 otherwise), the caller holds
 * both school scopes, and the two are distinct sibling leaves: non-group
 * children of the same group root (ADR-006 item 3).
 */
export async function assertSiblingLeaves(
  tx: Prisma.TransactionClient,
  tenantId: string,
  scope: ActorOrganizationScope,
  sourceId: string,
  destinationId: string,
): Promise<void> {
  const source = await loadTenantNode(tx, tenantId, sourceId, 'Source school');
  const destination = await loadTenantNode(
    tx,
    tenantId,
    destinationId,
    'Destination school',
  );
  assertBothSchoolScopes(scope, source.id, destination.id);
  const siblings =
    source.id !== destination.id &&
    source.type !== GROUP_ROOT_TYPE &&
    destination.type !== GROUP_ROOT_TYPE &&
    source.parent_organization_id !== null &&
    source.parent_organization_id === destination.parent_organization_id;
  if (!siblings) {
    throw new DomainException(
      ErrorCode.STAFF_TRANSFER_NOT_SIBLING,
      'Staff can only be transferred between two sibling schools of one group',
    );
  }
}

/**
 * Each leaf keeps its single profile and neither is archived. Feature 36 edge
 * case: a school archived while a transfer is pending refuses the transfer with
 * a typed reason; nothing is written, history is retained.
 */
export async function assertProfilesOpen(
  tx: Prisma.TransactionClient,
  tenantId: string,
  sourceId: string,
  destinationId: string,
): Promise<void> {
  const profiles = await tx.schools.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: { in: [sourceId, destinationId] },
    },
    select: { organization_id: true, archived_at: true },
    take: 2,
  });
  for (const [side, id] of [
    ['source', sourceId],
    ['destination', destinationId],
  ] as const) {
    const profile = profiles.find((row) => row.organization_id === id);
    if (!profile) {
      throw new DomainException(
        ErrorCode.SCHOOL_PAIR_CONFLICT,
        'The school profile pairing is not intact; the transfer was not applied',
        { side },
      );
    }
    if (profile.archived_at !== null) {
      throw new DomainException(
        ErrorCode.STAFF_TRANSFER_SCHOOL_ARCHIVED,
        'This school is archived; staff cannot be transferred into or out of it',
        { side },
      );
    }
  }
}

/**
 * The staff member is live in this tenant (404 otherwise) and still assigned to
 * the observed source (compare-and-set input). The current school of a staff
 * member outside the source is never revealed.
 */
export async function loadTransferStaff(
  tx: Prisma.TransactionClient,
  tenantId: string,
  staffId: string,
  sourceId: string,
): Promise<TransferStaff> {
  const staff = await tx.staff.findFirst({
    where: { id: staffId, tenant_id: tenantId, deleted_at: null },
    select: {
      id: true,
      user_id: true,
      profile_id: true,
      organization_id: true,
    },
  });
  if (!staff) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Staff member not found',
    );
  }
  if (staff.organization_id !== sourceId) {
    throw new DomainException(
      ErrorCode.STAFF_TRANSFER_CONFLICT,
      'This staff member is no longer assigned to the source school; re-read and retry',
    );
  }
  return { id: staff.id, user_id: staff.user_id, profile_id: staff.profile_id };
}

/**
 * The source school's principal is changed only through the principal-transfer
 * workflow; a general transfer would leave the source without its principal.
 */
export async function assertNotSourcePrincipal(
  tx: Prisma.TransactionClient,
  tenantId: string,
  sourceId: string,
  staff: TransferStaff,
): Promise<void> {
  const ids = [staff.user_id, ...(staff.profile_id ? [staff.profile_id] : [])];
  const leading = await tx.schools.count({
    where: {
      tenant_id: tenantId,
      organization_id: sourceId,
      principal_id: { in: ids },
    },
  });
  if (leading > 0) {
    throw new DomainException(
      ErrorCode.STAFF_TRANSFER_PRINCIPAL_ASSIGNED,
      'This staff member is the principal of the source school; use a principal transfer',
    );
  }
}

/** Compare-and-set on the staff row: exactly one concurrent transfer wins. */
export async function claimStaffAssignment(
  tx: Prisma.TransactionClient,
  tenantId: string,
  staffId: string,
  sourceId: string,
  destinationId: string,
): Promise<void> {
  const claimed = await tx.staff.updateMany({
    where: {
      id: staffId,
      tenant_id: tenantId,
      organization_id: sourceId,
      deleted_at: null,
    },
    data: { organization_id: destinationId, updated_at: new Date() },
  });
  if (claimed.count !== 1) {
    throw new DomainException(
      ErrorCode.STAFF_TRANSFER_CONFLICT,
      'A concurrent transfer changed this assignment; re-read and retry',
    );
  }
}

/**
 * Effective-dated history: close the open source assignment and open the
 * destination one. Rows are never overwritten; a staff member with no recorded
 * history gets a closed source row whose start is unrecorded (NULL), never a
 * guessed date.
 */
export async function rotateAssignmentHistory(
  tx: Prisma.TransactionClient,
  input: {
    tenantId: string;
    staffId: string;
    sourceId: string;
    destinationId: string;
    transferId: string;
    at: Date;
  },
): Promise<void> {
  const closed = await tx.staff_school_assignments.updateMany({
    where: {
      tenant_id: input.tenantId,
      staff_id: input.staffId,
      organization_id: input.sourceId,
      effective_to: null,
    },
    data: { effective_to: input.at, closed_by_transfer_id: input.transferId },
  });
  if (closed.count === 0) {
    await tx.staff_school_assignments.create({
      data: {
        tenant_id: input.tenantId,
        staff_id: input.staffId,
        organization_id: input.sourceId,
        effective_from: null,
        effective_to: input.at,
        closed_by_transfer_id: input.transferId,
      },
    });
  }
  await tx.staff_school_assignments.create({
    data: {
      tenant_id: input.tenantId,
      staff_id: input.staffId,
      organization_id: input.destinationId,
      effective_from: input.at,
      effective_to: null,
      opened_by_transfer_id: input.transferId,
    },
  });
}

/**
 * Re-file only the staff member's SOURCE-scoped role rows to the destination.
 * Nothing is added: tenant-wide rows and rows for other schools are untouched,
 * a row the destination already holds is dropped rather than duplicated, and
 * the source keeps no residual authority. The transfer therefore never
 * broadens what the person can reach. The profile's legacy school pointer is
 * moved only while it still names the source.
 */
export async function refileSchoolScope(
  tx: Prisma.TransactionClient,
  tenantId: string,
  staff: TransferStaff,
  sourceId: string,
  destinationId: string,
): Promise<void> {
  const held = await tx.user_roles.findMany({
    // prisma-scan-allow-unbounded: one person's roles in two schools, bounded
    // by the finite role catalogue (unique user/tenant/organization/role).
    where: {
      user_id: staff.user_id,
      tenant_id: tenantId,
      organization_id: { in: [sourceId, destinationId] },
    },
    select: { id: true, role: true, organization_id: true },
  });
  const atDestination = new Set(
    held
      .filter((row) => row.organization_id === destinationId)
      .map((row) => row.role),
  );
  for (const row of held.filter((r) => r.organization_id === sourceId)) {
    const where = {
      id: row.id,
      user_id: staff.user_id,
      tenant_id: tenantId,
      organization_id: sourceId,
    };
    if (atDestination.has(row.role)) {
      await tx.user_roles.deleteMany({ where });
    } else {
      await tx.user_roles.updateMany({
        where,
        data: { organization_id: destinationId, updated_at: new Date() },
      });
    }
  }
  // FR-003: the source-school scope stops authorizing at the next request.
  await bumpPrincipalAuthority(tx, {
    tenantId,
    principalId: staff.user_id,
    reason: 'SCHOOL_SCOPE',
    actorUserId: null,
  });
  const profileId = staff.profile_id ?? staff.user_id;
  await tx.profiles.updateMany({
    where: { id: profileId, tenant_id: tenantId, organization_id: sourceId },
    data: { organization_id: destinationId, school_id: destinationId },
  });
}
