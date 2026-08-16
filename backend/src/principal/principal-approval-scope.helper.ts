import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES, normalizeRole } from '../auth/app-roles';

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
    select: { tenant_id: true, organization_id: true, school_id: true },
  });
  if (!profile?.tenant_id) return null;
  const roles = await prisma.user_roles.findMany({
    where: { user_id: userId, tenant_id: profile.tenant_id },
    select: { role: true, organization_id: true },
    take: 100,
  });
  const normalized = roles.map((row) => ({
    role: normalizeRole(row.role),
    organizationId: row.organization_id,
  }));
  const tenantWide = normalized.some(
    ({ role }) => role !== null && TENANT_WIDE_ROLES.has(role),
  );
  const matchedOrganization = normalized.find(
    ({ role, organizationId }) =>
      !!organizationId && role !== null && SCHOOL_LEADERSHIP_ROLES.has(role),
  )?.organizationId;
  return {
    tenantId: profile.tenant_id,
    organizationId:
      matchedOrganization ?? profile.organization_id ?? profile.school_id,
    tenantWide,
  };
}

export function schoolScopeMissing(scope: PrincipalApprovalScope): boolean {
  return !scope.tenantWide && !scope.organizationId;
}
