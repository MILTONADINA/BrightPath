import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES, ROLE_ALIASES } from '../auth/app-roles';
import { ForbiddenException } from '@nestjs/common';

const TENANT_WIDE_ROLES = new Set<string>([
  APP_ROLES.OWNER,
  APP_ROLES.PLATFORM_ADMIN,
]);

const SCHOOL_LEADERSHIP_ROLES = new Set<string>([
  APP_ROLES.PRINCIPAL,
  APP_ROLES.DEPUTY_PRINCIPAL,
  APP_ROLES.TVET_PRINCIPAL,
  APP_ROLES.ADMIN,
  APP_ROLES.ORG_ADMIN,
]);

function storedRoleNames(roles: ReadonlySet<string>): string[] {
  return [
    ...roles,
    ...Object.entries(ROLE_ALIASES)
      .filter(([, canonical]) => roles.has(canonical))
      .map(([alias]) => alias),
  ];
}

export interface PrincipalApprovalScope {
  tenantId: string;
  organizationId: string | null;
  tenantWide: boolean;
}

/** Resolve scope from server-owned profile and role bindings, never request scope. */
export async function resolvePrincipalApprovalScope(
  prisma: PrismaService,
  userId: string,
): Promise<PrincipalApprovalScope | null> {
  if (!userId) return null;
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: {
      tenant_id: true,
      organization_id: true,
    },
  });
  if (!profile?.tenant_id) return null;
  // INV-TRUTH-004 / INV-TENANCY-002: a capped role catalogue could hide the
  // authorizing row, and populated school grants must bind capability/school
  // on that SAME row. Push the predicates into existence queries instead of
  // filtering a partial set.
  const [tenantGrant, schoolGrant, profileScopedSchoolGrant] =
    await Promise.all([
      prisma.user_roles.findFirst({
        where: {
          user_id: userId,
          tenant_id: profile.tenant_id,
          organization_id: null,
          role: {
            in: storedRoleNames(TENANT_WIDE_ROLES),
            mode: 'insensitive',
          },
        },
        select: { id: true },
      }),
      prisma.user_roles.findFirst({
        where: {
          user_id: userId,
          tenant_id: profile.tenant_id,
          organization_id: { not: null },
          role: {
            in: storedRoleNames(SCHOOL_LEADERSHIP_ROLES),
            mode: 'insensitive',
          },
        },
        select: { organization_id: true },
        orderBy: { organization_id: 'asc' },
      }),
      // Compatibility: several live writers historically stored school
      // leadership roles without organization_id while storing the school on the
      // profile. The role row must still supply capability; the profile may only
      // supply scope after that qualifying grant has been found in this tenant.
      prisma.user_roles.findFirst({
        where: {
          user_id: userId,
          tenant_id: profile.tenant_id,
          organization_id: null,
          role: {
            in: storedRoleNames(SCHOOL_LEADERSHIP_ROLES),
            mode: 'insensitive',
          },
        },
        select: { id: true },
      }),
    ]);
  // profiles.school_id was dropped in the live applied DDL. The expand-contract
  // migration backfilled organization_id before that drop, so only the
  // canonical live column is safe to read here.
  const profileOrganizationId = profile.organization_id ?? null;
  return {
    tenantId: profile.tenant_id,
    organizationId:
      schoolGrant?.organization_id ??
      (profileScopedSchoolGrant ? profileOrganizationId : null),
    tenantWide: tenantGrant !== null,
  };
}

export function schoolScopeMissing(scope: PrincipalApprovalScope): boolean {
  return !scope.tenantWide && !scope.organizationId;
}

/** Missing approval authority is an error state, never an all-clear queue. */
export async function requirePrincipalApprovalScope(
  prisma: PrismaService,
  userId: string,
): Promise<PrincipalApprovalScope> {
  const scope = await resolvePrincipalApprovalScope(prisma, userId);
  if (!scope || schoolScopeMissing(scope)) {
    throw new ForbiddenException('Principal approval scope is unavailable');
  }
  return scope;
}
