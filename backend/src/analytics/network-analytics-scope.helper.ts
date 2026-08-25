import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  type ActorRoleRow,
  assertActorScopedToOrganization,
  assertScopeCoversOrganization,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';

const NETWORK_ANALYTICS_ROLES = ['platform_admin', 'owner', 'org_admin'];

export interface NetworkAnalyticsCaller {
  /** JWT tenant snapshot captured before the handler runs. */
  tenantId?: string;
  /** Rows whose own role authorized the network-analytics route. */
  authorizedRoleRows: ActorRoleRow[];
}

/** Organization analytics must never fall back to platform-wide counts. */
export async function getScopedNetworkAnalytics(
  prisma: PrismaService,
  userId: string,
  organizationId: string,
  caller?: NetworkAnalyticsCaller,
) {
  let tenantId = caller?.tenantId;
  if (caller) {
    const authorizers = roleRowsAuthorizingCapabilities(
      caller.authorizedRoleRows,
      NETWORK_ANALYTICS_ROLES,
    );
    if (authorizers.length === 0) {
      throw new ForbiddenException(
        'No role row authorizes organization analytics',
      );
    }

    if (!tenantId) {
      // A tenantless account is useful here only when its actual route-
      // authorizing row is the global platform_admin grant. Resolve the target
      // tenant from the server-owned organization row; never from the client.
      const globalPlatformAdmin = authorizers.some(
        (row) => row.role === 'platform_admin' && row.organization_id == null,
      );
      if (!globalPlatformAdmin) {
        throw new ForbiddenException('Tenant context is required');
      }
      const globalOrganization = await prisma.organizations.findFirst({
        where: { id: organizationId },
        select: { id: true, tenant_id: true },
      });
      if (!globalOrganization) {
        throw new ForbiddenException('Organization not found');
      }
      tenantId = globalOrganization.tenant_id;
    } else {
      assertScopeCoversOrganization(
        scopeFromRoleRows(authorizers),
        organizationId,
        'that organization',
      );
    }
  } else {
    // Compatibility for internal callers while HTTP handlers migrate to the
    // immutable JWT + RolesGuard snapshot above.
    const profile = await prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    tenantId = profile?.tenant_id ?? undefined;
    if (!tenantId) throw new ForbiddenException('Tenant context is required');
  }

  const organization = await prisma.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!organization) throw new ForbiddenException('Organization not found');
  if (!caller) {
    await assertActorScopedToOrganization(
      prisma,
      tenantId,
      userId,
      organizationId,
      NETWORK_ANALYTICS_ROLES,
      'that organization',
    );
  }
  const [tenants, schools, totalStudents] = await Promise.all([
    prisma.tenants.count({ where: { id: tenantId } }),
    prisma.schools.count({
      where: { tenant_id: tenantId, organization_id: organizationId },
    }),
    prisma.students.count({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        current_status: 'active',
        deleted_at: null,
      },
    }),
  ]);
  return { tenants, schools, totalStudents };
}
