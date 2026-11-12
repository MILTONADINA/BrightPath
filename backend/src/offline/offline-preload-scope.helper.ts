import { APP_ROLES } from '../auth/app-roles';
import {
  ActorOrganizationScope,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

export const OFFLINE_PRELOAD_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.DEPUTY_PRINCIPAL,
  APP_ROLES.DIRECTOR_OF_STUDIES,
  APP_ROLES.REGISTRAR,
  APP_ROLES.HOD,
  APP_ROLES.CLASS_TEACHER,
  APP_ROLES.TEACHER,
] as const;

export interface OfflinePreloadScope {
  tenantId: string;
  organizationScope: ActorOrganizationScope;
}

/** The caller's tenant from the profiles row; null when it has none. */
export async function resolveOfflinePreloadTenant(
  prisma: PrismaService,
  userId: string,
): Promise<string | null> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  return profile?.tenant_id ?? null;
}

/** The school scope the caller's preload roles grant inside `tenantId`. */
export function resolveOfflinePreloadOrganizationScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<ActorOrganizationScope> {
  return resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    OFFLINE_PRELOAD_ROLES,
  );
}

export async function resolveOfflinePreloadScope(
  prisma: PrismaService,
  userId: string,
): Promise<OfflinePreloadScope | null> {
  const tenantId = await resolveOfflinePreloadTenant(prisma, userId);
  if (!tenantId) return null;
  return {
    tenantId,
    organizationScope: await resolveOfflinePreloadOrganizationScope(
      prisma,
      tenantId,
      userId,
    ),
  };
}

/**
 * Feature 28 (Data Ownership, "Tenant and school predicates"): profile
 * admission narrows, it never replaces the scope predicates. The preload
 * reads only schools that are both in the caller's role scope and admitted
 * for `offline.preload`, always as an explicit school list: a tenant-wide
 * role row becomes the admitted leaf-school list (bounded at 100 by the
 * admission derivation), never an omitted school predicate.
 */
export function narrowPreloadScopeToAdmitted(
  scope: ActorOrganizationScope,
  admittedOrganizationIds: readonly string[],
): ActorOrganizationScope {
  const admitted = new Set(admittedOrganizationIds);
  const organizationIds = scope.tenantWide
    ? [...admitted]
    : scope.organizationIds.filter((id) => admitted.has(id));
  return { tenantWide: false, organizationIds };
}
