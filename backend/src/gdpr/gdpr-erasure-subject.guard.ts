import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Delegate surface this guard needs — satisfied by PrismaService or a tx. */
type ErasureSubjectClient = Pick<PrismaService, 'user_roles' | 'profiles'>;

/**
 * Refuse to erase a user who is not a member of the caller's tenant.
 *
 * POST /gdpr/data-erasure is @Roles(ADMIN, PRINCIPAL) — it authorizes the
 * CALLER but nothing tied the SUBJECT to the caller's tenant, and the subject
 * id comes straight from the request body. Prisma runs as service_role and
 * bypasses RLS, so nothing downstream re-checked it either.
 *
 * That mattered most for a user with no user_roles rows anywhere — a fresh
 * signup, someone mid-onboarding, or an account whose roles were just revoked.
 * eraseIdentityAccess counts the roles that remain after deleting the caller
 * tenant's, finds zero, and takes the GLOBAL branch: the profile is anonymized
 * to ERASED_*, status set to disabled, and every auth session destroyed. So an
 * admin of any tenant could permanently destroy an account belonging to nobody
 * they administer.
 *
 * Membership is either a role in this tenant or a profile stamped with it —
 * the second matters because a user can be provisioned before any role grant,
 * and that is exactly the case the global branch would have eaten.
 *
 * Throws 404 rather than 403 deliberately: a distinct 403 would confirm that a
 * given user id exists somewhere in the platform.
 */
export async function assertErasureSubjectInTenant(
  prisma: ErasureSubjectClient,
  userId: string,
  tenantId: string,
): Promise<void> {
  if (!tenantId) {
    throw new NotFoundException('User not found in this tenant');
  }

  const role = await prisma.user_roles.findFirst({
    where: { user_id: userId, tenant_id: tenantId },
    select: { id: true },
  });
  if (role) return;

  const profile = await prisma.profiles.findFirst({
    where: { id: userId, tenant_id: tenantId },
    select: { id: true },
  });
  if (profile) return;

  throw new NotFoundException('User not found in this tenant');
}
