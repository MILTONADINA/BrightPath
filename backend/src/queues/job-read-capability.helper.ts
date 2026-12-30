import { ForbiddenException, Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES, normalizeRole } from '../auth/app-roles';
import { withoutUnprovenPlatformLabels } from '../auth/platform-operator-authority.helper';
import type { RoleGrantClient } from '../auth/role-grants/role-grant.resolver';
import {
  resolveActorCapabilityOrganizationScope,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import {
  rolesForJobsCapability,
  type JobsCapability,
} from '../common/capabilities/workflow-files-offline-jobs.capabilities';

/**
 * FR-011: job read surfaces authorize by CATALOGUED CAPABILITY, resolved from
 * the caller's persisted `user_roles` ROWS for that capability - never from
 * the role labels a guard attached to the request (RBAC.md: a label alone
 * never creates authority). Every decision fails closed.
 */
const logger = new Logger('JobReadCapability');

export class JobReadCapabilityDenied extends ForbiddenException {
  constructor() {
    super('Job read requires a catalogued capability grant');
  }
}

/**
 * Resolve the school scope one jobs capability grants inside `tenantId`.
 * Only rows whose own role carries the capability contribute; no row -> 403.
 */
export async function resolveJobsCapabilityScope(
  prisma: Pick<PrismaService, 'user_roles'>,
  capability: JobsCapability,
  tenantId: string | null | undefined,
  userId: string | null | undefined,
): Promise<ActorOrganizationScope> {
  const roles = rolesForJobsCapability(capability);
  if (!tenantId || !userId || roles.length === 0) {
    logger.warn(
      `Job read denied capability=${capability} reason=no-tenant-or-grant`,
    );
    throw new JobReadCapabilityDenied();
  }
  try {
    return await resolveActorCapabilityOrganizationScope(
      prisma,
      tenantId,
      userId,
      roles,
    );
  } catch (error) {
    if (error instanceof ForbiddenException) {
      logger.warn(
        `Job read denied capability=${capability} reason=no-capability-row`,
      );
      throw new JobReadCapabilityDenied();
    }
    throw error;
  }
}

/**
 * Control-plane grant: a GLOBAL (tenant_id IS NULL, organization_id IS NULL)
 * role row that carries `capability`. Used only for the platform operator's
 * tenant-less counts view; it grants no school content. Only the
 * PLATFORM_ADMIN entry of the capability's grant set counts here: a global
 * row of any other role never opens the control plane.
 */
export async function holdsGlobalJobsCapability(
  prisma: Pick<PrismaService, 'user_roles'> & RoleGrantClient,
  capability: JobsCapability,
  userId: string | null | undefined,
): Promise<boolean> {
  const roles = rolesForJobsCapability(capability).filter(
    (role) => role === APP_ROLES.PLATFORM_ADMIN,
  );
  if (!userId || roles.length === 0) return false;
  const rows = await prisma.user_roles.findMany({
    // prisma-scan-allow-unbounded: the caller's own global rows; DISTINCT bounds
    // the result by the finite role catalogue.
    where: { user_id: userId, tenant_id: null, organization_id: null },
    select: { role: true, organization_id: true },
    distinct: ['role'],
  });
  // INV-AUTHZ-350: the platform label needs a live operator grant.
  const proven = await withoutUnprovenPlatformLabels(prisma, userId, rows);
  return proven.some(
    (row) => normalizeRole(row.role) === APP_ROLES.PLATFORM_ADMIN,
  );
}
