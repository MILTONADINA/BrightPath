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
const APPROVAL_ROLES = new Set<string>([
  ...TENANT_WIDE_ROLES,
  ...SCHOOL_LEADERSHIP_ROLES,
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
  organizationIds: string[];
  tenantWide: boolean;
}

/** Resolve scope from server-owned profile and role bindings, never request scope. */
export async function resolvePrincipalApprovalScope(
  prisma: PrismaService,
  userId: string,
  beforeRoleRead?: (tenantId: string) => Promise<void>,
): Promise<PrincipalApprovalScope | null> {
  if (!userId) return null;
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) return null;
  await beforeRoleRead?.(profile.tenant_id);
  // INV-TRUTH-004 / INV-TENANCY-002: a capped role catalogue could hide the
  // authorizing row, and populated school grants must bind capability/school
  // on that SAME row. Push the predicates into existence queries instead of
  // filtering a partial set.
  const [tenantGrant, schoolGrants] = await Promise.all([
    prisma.user_roles.findFirst({
      where: {
        user_id: userId,
        tenant_id: profile.tenant_id,
        organization_id: null,
        role: {
          in: storedRoleNames(APPROVAL_ROLES),
          mode: 'insensitive',
        },
      },
      select: { id: true },
    }),
    prisma.user_roles.findMany({
      // prisma-scan-allow-unbounded: INV-TRUTH-004/INV-TENANCY-002 require
      // every qualifying school grant; a cap would silently omit authority.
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
      distinct: ['organization_id'],
    }),
  ]);
  const organizationIds = new Set(
    schoolGrants
      .map((grant) => grant.organization_id)
      .filter((id): id is string => id !== null),
  );
  return {
    tenantId: profile.tenant_id,
    organizationIds: [...organizationIds],
    tenantWide: tenantGrant !== null,
  };
}

export function schoolScopeMissing(scope: PrincipalApprovalScope): boolean {
  return !scope.tenantWide && scope.organizationIds.length === 0;
}

/** Missing approval authority is an error state, never an all-clear queue. */
export async function requirePrincipalApprovalScope(
  prisma: PrismaService,
  userId: string,
  beforeRoleRead?: (tenantId: string) => Promise<void>,
): Promise<PrincipalApprovalScope> {
  const scope = await resolvePrincipalApprovalScope(
    prisma,
    userId,
    beforeRoleRead,
  );
  if (!scope || schoolScopeMissing(scope)) {
    throw new ForbiddenException('Principal approval scope is unavailable');
  }
  return scope;
}
