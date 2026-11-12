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

export async function resolveOfflinePreloadScope(
  prisma: PrismaService,
  userId: string,
): Promise<OfflinePreloadScope | null> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) return null;
  return {
    tenantId: profile.tenant_id,
    organizationScope: await resolveActorCapabilityOrganizationScope(
      prisma,
      profile.tenant_id,
      userId,
      OFFLINE_PRELOAD_ROLES,
    ),
  };
}
