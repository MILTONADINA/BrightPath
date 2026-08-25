import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';

/** Resolve tenant membership from the authenticated caller's profile. */
export async function tenantOf(
  prisma: PrismaService,
  userId: string,
): Promise<string | null> {
  if (!userId) return null;
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  return profile?.tenant_id ?? null;
}

/**
 * Require a target profile in the resolved caller tenant.
 *
 * login_attempts accepts a separate user_id and tenant_id; without this check a
 * tenant-A admin can stamp failures against tenant B's user and poison lockout.
 */
export async function assertUserInTenant(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<void> {
  const target = await prisma.profiles.findFirst({
    where: { id: userId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!target) throw new NotFoundException('User not found in tenant');
}

/** Resolve the caller tenant and prove the administrative target belongs to it. */
export async function tenantForTargetUser(
  prisma: PrismaService,
  callerId: string,
  targetUserId: string,
  scope: ActorOrganizationScope | undefined,
): Promise<string> {
  const tenantId = await tenantOf(prisma, callerId);
  if (!tenantId) throw new ForbiddenException('Tenant context required');
  const target = await prisma.profiles.findFirst({
    where: { id: targetUserId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  if (!target) throw new NotFoundException('User not found in tenant');
  assertScopeCoversOrganization(
    scope ?? { tenantWide: false, organizationIds: [] },
    target.organization_id ?? null,
  );
  return tenantId;
}
