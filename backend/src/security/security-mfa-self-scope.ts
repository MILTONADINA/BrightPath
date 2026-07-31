import { ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { assertActorCanMutateRole } from '../auth/role-mutation-policy';

// Roles allowed to verify ANOTHER user's MFA. Every other authenticated role
// (teacher/parent/student) may only verify their OWN (req.user.sub === :userId).
const MFA_VERIFY_ADMIN_ROLES = [
  'platform_admin',
  'admin',
  'owner',
  'principal',
];

/**
 * Self-scope guard for `POST /security/mfa/:userId/verify`.
 *
 * SameTenantUserGuard only proves :userId is a tenant-mate of the caller — it
 * does NOT prove it IS the caller. Because the verify route uniquely grants the
 * low-tier roles teacher/parent/student, without this check any of them could
 * submit MFA/backup codes against a tenant-mate's account (e.g. an admin's),
 * brute-forcing the TOTP/recovery codes and reading backupCodesRemaining as an
 * oracle. Restrict the action to the caller themselves unless they hold an
 * elevated tenant role (admin/owner/principal) — the legit admin-recovery flow.
 *
 * An HTTP request always carries req.user (populated by SupabaseGuard). A bare
 * in-process call (no req, or no prisma) has no caller to scope to and passes
 * through — production traffic is always an HTTP request, so it is always scoped.
 */
export async function assertMfaSelfOrAdmin(
  prisma: PrismaService | undefined,
  req: Request | undefined,
  userId: string,
): Promise<void> {
  if (!req || !prisma) return;
  const callerId = (req.user as { sub?: string })?.sub;
  if (callerId && callerId === userId) return;
  if (!callerId) {
    throw new ForbiddenException('Cannot verify MFA for another user');
  }
  const tenantId = (req.user as { tenant_id?: string })?.tenant_id ?? null;
  const rows = await prisma.$queryRaw<Array<{ user_id: string; role: string }>>`
    SELECT user_id, role FROM user_roles
    WHERE user_id IN (${callerId}::uuid, ${userId}::uuid)
      AND (tenant_id = ${tenantId}::uuid OR tenant_id IS NULL)`;
  const actorRoles = rows
    .filter((row) => row.user_id === callerId)
    .map((row) => row.role);
  if (!actorRoles.some((role) => MFA_VERIFY_ADMIN_ROLES.includes(role))) {
    throw new ForbiddenException('Cannot verify MFA for another user');
  }
  for (const { role } of rows.filter((row) => row.user_id === userId)) {
    assertActorCanMutateRole(actorRoles, role);
  }
}
