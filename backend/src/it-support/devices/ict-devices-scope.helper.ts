import type { Prisma } from '@prisma/client';
import {
  type IctCapability,
  type IctGrantSource,
  type IctOperation,
  resolveIctCapabilityScope,
  scopeCoversLeaf,
  scopeIsEmpty,
} from '../../common/capabilities/ict-support.capabilities';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  ICT_NON_STAFF_ROLES,
  ICT_TENANT_LEAF_LIMIT,
} from './ict-devices.constants';
import {
  ictCapabilityDenied,
  ictDeviceNotFound,
  logIctDenial,
} from './ict-devices-errors';

type ScopeReader = Pick<PrismaService, 'organizations' | 'user_roles'>;

/** Verified server-side actor context; never read from a body field. */
export interface IctActor {
  tenantId: string;
  actorId: string;
}

/**
 * The explicit leaf ids an actor holds `capability` in (FR-001, ADR-006).
 * Deny-by-default: with no grant row (OWNER-GRANT-001 undecided, the only
 * grant source returns nothing) the result is a 403 with a redacted log. A
 * tenant-wide grant is expanded into the tenant's own organization ids so every
 * query still carries an explicit `organization_id IN (...)` predicate.
 */
export async function resolveIctLeaves(
  prisma: ScopeReader,
  grants: IctGrantSource,
  actor: IctActor,
  operation: IctOperation,
): Promise<string[]> {
  if (!actor.tenantId || !actor.actorId || !operation.capability) {
    logIctDenial(operation.operationId, 'missing_context');
    throw ictCapabilityDenied();
  }
  const scope = resolveIctCapabilityScope(
    await grants.listGrants(actor.tenantId, actor.actorId),
    operation.capability as IctCapability,
  );
  if (scopeIsEmpty(scope)) {
    logIctDenial(operation.operationId, 'capability_missing');
    throw ictCapabilityDenied();
  }
  if (!scope.tenantWide) return [...scope.organizationIds];
  const rows = await prisma.organizations.findMany({
    where: { tenant_id: actor.tenantId },
    select: { id: true },
    orderBy: { id: 'asc' },
    take: ICT_TENANT_LEAF_LIMIT + 1,
  });
  if (rows.length > ICT_TENANT_LEAF_LIMIT) {
    // Fail closed rather than silently truncating the visible scope.
    logIctDenial(operation.operationId, 'tenant_scope_unbounded');
    throw ictCapabilityDenied();
  }
  return rows.map((row) => row.id);
}

/** Write target: the body names a leaf; it is authority only if a grant covers it. */
export async function requireWritableLeaf(
  prisma: ScopeReader,
  grants: IctGrantSource,
  actor: IctActor,
  operation: IctOperation,
  organizationId: string,
): Promise<string> {
  const leaves = await resolveIctLeaves(prisma, grants, actor, operation);
  const covered = scopeCoversLeaf(
    {
      capability: operation.capability as IctCapability,
      tenantWide: false,
      organizationIds: leaves,
    },
    organizationId,
  );
  const leaf = covered
    ? await prisma.organizations.findFirst({
        where: { id: organizationId, tenant_id: actor.tenantId },
        select: { id: true },
      })
    : null;
  if (!leaf) {
    logIctDenial(operation.operationId, 'leaf_not_granted');
    throw ictCapabilityDenied();
  }
  return leaf.id;
}

/** tenant AND leaf AND resource id, in one predicate (Data Ownership: resource scope). */
export function deviceScopeWhere(
  tenantId: string,
  leaves: readonly string[],
  deviceId: string,
): Prisma.ict_devicesWhereInput {
  return {
    id: deviceId,
    tenant_id: tenantId,
    organization_id: { in: [...leaves] },
  };
}

/**
 * A custodian must be a staff principal of the same tenant who holds a role row
 * in the device's leaf (or an explicit tenant-wide staff row). Learners and
 * guardians cannot hold devices in V1 (Compliance: device custody). A miss is
 * the uniform not-found, so the check is no existence oracle for user ids.
 */
export async function assertCustodianInLeaf(
  prisma: ScopeReader,
  tenantId: string,
  organizationId: string,
  custodianId: string | null,
  operationId: string,
): Promise<void> {
  if (custodianId === null) return;
  const row = await prisma.user_roles.findFirst({
    where: {
      user_id: custodianId,
      tenant_id: tenantId,
      OR: [{ organization_id: organizationId }, { organization_id: null }],
      role: { notIn: [...ICT_NON_STAFF_ROLES] },
    },
    select: { id: true },
  });
  if (!row) {
    logIctDenial(operationId, 'custodian_out_of_scope');
    throw ictDeviceNotFound();
  }
}
