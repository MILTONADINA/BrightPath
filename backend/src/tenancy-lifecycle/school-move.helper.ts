import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  type ActorOrganizationScope,
  assertScopeCoversOrganization,
} from '../common/organization-scope.helper';

/** ADR-006 item 2: the only administrative container type. */
export const GROUP_ROOT_TYPE = 'group';

export interface TopologyNode {
  id: string;
  type: string;
  parent_organization_id: string | null;
}

const NODE_SELECT = {
  id: true,
  type: true,
  parent_organization_id: true,
} as const;

/**
 * Read one organization inside the caller's tenant. A foreign or unknown id is
 * "not found" (404), never "forbidden", so nothing about another tenant leaks.
 */
export async function loadTenantNode(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  subject: string,
): Promise<TopologyNode> {
  const node = await tx.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: NODE_SELECT,
  });
  if (!node) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      `${subject} not found`,
    );
  }
  return node;
}

function topologyRefusal(reason: string): DomainException {
  return new DomainException(
    ErrorCode.SCHOOL_MOVE_TOPOLOGY_INVALID,
    'This move is not permitted by the tenant topology',
    { reason },
  );
}

/**
 * ADR-006 items 2, 3 and 9: only a direct leaf child of a group root moves,
 * only to ANOTHER group root of the same tenant (both nodes were read with the
 * tenant predicate), and no deeper nesting is created by implication.
 */
export function assertMovableTopology(
  leaf: TopologyNode,
  destination: TopologyNode,
  expectedParentId: string,
): string {
  if (leaf.type === GROUP_ROOT_TYPE)
    throw topologyRefusal('SUBJECT_IS_GROUP_ROOT');
  // A standalone tenant's root is itself the leaf (ADR-006 item 4): it has no
  // source group to move out of, so it is not movable here.
  const source = leaf.parent_organization_id;
  if (source === null) throw topologyRefusal('SUBJECT_IS_STANDALONE_ROOT');
  if (destination.type !== GROUP_ROOT_TYPE) {
    throw topologyRefusal('DESTINATION_NOT_GROUP_ROOT');
  }
  if (destination.parent_organization_id !== null) {
    throw topologyRefusal('DESTINATION_NOT_ROOT');
  }
  if (destination.id === source)
    throw topologyRefusal('DESTINATION_IS_CURRENT_PARENT');
  if (expectedParentId !== source) {
    throw new DomainException(
      ErrorCode.SCHOOL_MOVE_CONFLICT,
      'The school moved since you opened it; re-read and retry',
    );
  }
  return source;
}

/**
 * FR-015: current authority over the leaf, its source group and the
 * destination group, all from the SAME route-authorizing role rows. A
 * source-only or destination-only grant is refused.
 */
export function assertSourceAndDestinationAuthority(
  scope: ActorOrganizationScope,
  leafId: string,
  sourceId: string,
  destinationId: string,
): void {
  assertScopeCoversOrganization(scope, leafId, 'that school');
  assertScopeCoversOrganization(scope, sourceId, 'the source group');
  assertScopeCoversOrganization(scope, destinationId, 'the destination group');
}

/**
 * ADR-006 item 4 / SCHOOL-SCOPE-AC-002: the leaf keeps exactly one school
 * profile in the same tenant across the move. An unpaired leaf is refused so a
 * move never carries orphan topology to a new group.
 */
export async function assertLeafPaired(
  tx: Prisma.TransactionClient,
  tenantId: string,
  leafId: string,
): Promise<void> {
  const profiles = await tx.schools.count({
    where: { organization_id: leafId, tenant_id: tenantId },
  });
  if (profiles !== 1) {
    throw new DomainException(
      ErrorCode.SCHOOL_PAIR_CONFLICT,
      'The school profile pairing is not intact; the move was not applied',
    );
  }
}

/**
 * Compare-and-set reparent: succeeds only while the leaf still sits under the
 * observed source in this tenant. Runs inside the move transaction, so a
 * failure after this point rolls the parent back (never a partial reparent).
 */
export async function reparentLeaf(
  tx: Prisma.TransactionClient,
  tenantId: string,
  leafId: string,
  sourceId: string,
  destinationId: string,
): Promise<void> {
  const moved = await tx.organizations.updateMany({
    where: {
      id: leafId,
      tenant_id: tenantId,
      parent_organization_id: sourceId,
      NOT: { type: GROUP_ROOT_TYPE },
    },
    data: { parent_organization_id: destinationId, updated_at: new Date() },
  });
  if (moved.count !== 1) {
    throw new DomainException(
      ErrorCode.SCHOOL_MOVE_CONFLICT,
      'The school moved concurrently; re-read and retry',
    );
  }
}

/** Replay authority: the stored move's three nodes must still be covered. */
export function assertReplayAuthority(
  scope: ActorOrganizationScope,
  stored: {
    organization_id: string;
    from_parent_id: string;
    to_parent_id: string;
  },
): void {
  assertSourceAndDestinationAuthority(
    scope,
    stored.organization_id,
    stored.from_parent_id,
    stored.to_parent_id,
  );
}

/**
 * Bounded keyset page over the caller's own tenant topology, limited to the
 * nodes the caller's route-authorizing role rows cover (a tenant-wide caller
 * sees the tenant; a school-scoped caller sees only its schools). The tenant
 * predicate is always explicit: Prisma bypasses RLS.
 */
export async function listScopedTopology(
  prisma: Pick<Prisma.TransactionClient, 'organizations'>,
  tenantId: string,
  scope: ActorOrganizationScope,
  after: string | undefined,
  limit: number,
): Promise<{
  items: Array<TopologyNode & { name: string }>;
  next_cursor: string | null;
  pagination: 'LIVE_KEYSET';
}> {
  const take = Math.min(Math.max(limit, 1), 100);
  const rows = await prisma.organizations.findMany({
    where: {
      tenant_id: tenantId,
      ...(scope.tenantWide ? {} : { id: { in: scope.organizationIds } }),
      ...(after ? { AND: [{ id: { gt: after } }] } : {}),
    },
    select: { ...NODE_SELECT, name: true },
    orderBy: { id: 'asc' },
    take: take + 1,
  });
  const items = rows.slice(0, take);
  return {
    items,
    next_cursor: rows.length > take ? items[items.length - 1].id : null,
    pagination: 'LIVE_KEYSET',
  };
}
