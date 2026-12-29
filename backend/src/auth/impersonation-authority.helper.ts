import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DISABLED_PROFILE_STATUSES } from './account-access-status';
import { APP_ROLES, normalizeRole } from './app-roles';
import { withoutUnprovenPlatformLabels } from './platform-operator-authority.helper';
import type { RoleGrantClient } from './role-grants/role-grant.resolver';

interface ImpersonationRoleRow {
  role: string;
  organization_id: string | null;
}

export interface ImpersonationAuthority {
  impersonatorRoles: ImpersonationRoleRow[];
  targetRoles: ImpersonationRoleRow[];
  tenantId: string;
  targetOrganization: string;
}

const TARGET_UNAVAILABLE = 'Target user is not available for impersonation';

/**
 * INV-SEC-012: a locked or disabled account must not be the subject of a new or
 * continuing impersonation. Shared by the start path and the effective-session path.
 */
export const UNAVAILABLE_TARGET_STATUSES: readonly string[] = Object.freeze([
  'locked',
  ...DISABLED_PROFILE_STATUSES,
]);

function denyUnavailableTarget(): never {
  throw new ForbiddenException(TARGET_UNAVAILABLE);
}

/**
 * INV-TENANCY-002: pair an impersonation capability with the school carried by
 * that SAME admin/owner role row. A role held in school A must never combine
 * with an unrelated row or tenant membership to authorize a target in B.
 */
export async function resolveImpersonationAuthority(
  prisma: Pick<PrismaService, 'organizations' | '$queryRaw'> & RoleGrantClient,
  adminId: string,
  targetUserId: string,
  tenantId: string | undefined,
  allowGlobalPlatformAdmin = false,
): Promise<ImpersonationAuthority> {
  if (!adminId || !targetUserId) denyUnavailableTarget();
  if (!tenantId && !allowGlobalPlatformAdmin) denyUnavailableTarget();
  // Include the tenant in the lookup itself so a missing id and a cross-tenant
  // id have the same externally observable result.
  const targetProfile = await prisma.profiles.findFirst({
    where: {
      id: targetUserId,
      ...(tenantId ? { tenant_id: tenantId } : { tenant_id: { not: null } }),
    },
    select: {
      tenant_id: true,
      organization_id: true,
      school_id: true,
      status: true,
    },
  });
  if (!targetProfile) denyUnavailableTarget();
  if (UNAVAILABLE_TARGET_STATUSES.includes(targetProfile.status ?? '')) {
    denyUnavailableTarget();
  }
  const effectiveTenantId = targetProfile.tenant_id;
  if (!effectiveTenantId) denyUnavailableTarget();

  const canonicalOrganization = targetProfile.organization_id ?? null;
  const legacyOrganization = targetProfile.school_id ?? null;
  if (
    canonicalOrganization &&
    legacyOrganization &&
    canonicalOrganization !== legacyOrganization
  ) {
    denyUnavailableTarget();
  }
  const targetOrganization = canonicalOrganization ?? legacyOrganization;
  if (!targetOrganization) denyUnavailableTarget();

  const organization = await prisma.organizations.findFirst({
    where: { id: targetOrganization, tenant_id: effectiveTenantId },
    select: { id: true },
  });
  if (!organization) denyUnavailableTarget();

  const impersonatorRoleRows = tenantId
    ? await prisma.$queryRaw<ImpersonationRoleRow[]>`
        SELECT role, organization_id FROM user_roles
        WHERE user_id = ${adminId}
          AND (tenant_id = ${effectiveTenantId}::uuid OR tenant_id IS NULL)
      `
    : await prisma.$queryRaw<ImpersonationRoleRow[]>`
        SELECT role, organization_id FROM user_roles
        WHERE user_id = ${adminId} AND tenant_id IS NULL
      `;
  const targetRoles = await prisma.$queryRaw<
    ImpersonationRoleRow[]
  >`SELECT role, organization_id FROM user_roles WHERE user_id = ${targetUserId} AND (tenant_id = ${effectiveTenantId}::uuid OR tenant_id IS NULL)`;

  // INV-AUTHZ-350: on the global path the platform label needs a live grant.
  // Target rows are left whole: they only ever make the rank ceiling stricter.
  const provenRows = tenantId
    ? impersonatorRoleRows
    : await withoutUnprovenPlatformLabels(
        prisma,
        adminId,
        impersonatorRoleRows,
      );
  const impersonatorRoles = provenRows.filter((row) => {
    const role = normalizeRole(row.role);
    const qualifies = tenantId
      ? role === APP_ROLES.ADMIN || role === APP_ROLES.OWNER
      : role === APP_ROLES.PLATFORM_ADMIN && row.organization_id == null;
    const coversTarget =
      row.organization_id == null || row.organization_id === targetOrganization;
    return qualifies && coversTarget;
  });
  // INV-AUTHZ-059 (AZ-024): a target outside every school the caller's
  // admin/owner rows cover is refused exactly like a missing id, so the start
  // route is never an oracle for another school's users or their status.
  if (impersonatorRoles.length === 0) denyUnavailableTarget();

  return {
    impersonatorRoles,
    targetRoles,
    tenantId: effectiveTenantId,
    targetOrganization,
  };
}
