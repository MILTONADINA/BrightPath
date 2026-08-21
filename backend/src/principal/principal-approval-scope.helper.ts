import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES, ROLE_ALIASES } from '../auth/app-roles';

const TENANT_WIDE_ROLES = new Set<string>([
  APP_ROLES.OWNER,
  APP_ROLES.ORG_ADMIN,
  APP_ROLES.PLATFORM_ADMIN,
]);

const SCHOOL_LEADERSHIP_ROLES = new Set<string>([
  APP_ROLES.PRINCIPAL,
  APP_ROLES.DEPUTY_PRINCIPAL,
  APP_ROLES.TVET_PRINCIPAL,
  APP_ROLES.ADMIN,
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

/** Resolve scope from server-owned profile and role bindings, never schoolId. */
export async function resolvePrincipalApprovalScope(
  prisma: PrismaService,
  userId: string,
): Promise<PrincipalApprovalScope | null> {
  if (!userId) return null;
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) return null;
  // INV-TRUTH-004 / INV-TENANCY-002: a capped role catalogue could hide the
  // authorizing row, and capability/school must come from that SAME row. Push
  // both predicates into existence queries instead of filtering a partial set.
  const [tenantGrant, schoolGrant] = await Promise.all([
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
  ]);
  return {
    tenantId: profile.tenant_id,
    organizationId: schoolGrant?.organization_id ?? null,
    tenantWide: tenantGrant !== null,
  };
}

export function schoolScopeMissing(scope: PrincipalApprovalScope): boolean {
  return !scope.tenantWide && !scope.organizationId;
}
