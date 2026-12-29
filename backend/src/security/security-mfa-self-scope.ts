import { ForbiddenException } from '@nestjs/common';
import { requireTenantId } from '../common/require-tenant-id';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { assertActorCanMutateRole } from '../auth/role-mutation-policy';
import {
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
  scopeCoversOrganization,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { withoutUnprovenPlatformLabels } from '../auth/platform-operator-authority.helper';

// Roles allowed to verify ANOTHER user's MFA. Every other authenticated role
// (teacher/parent/student) may only verify their OWN (req.user.sub === :userId).
const MFA_VERIFY_ADMIN_ROLES = [
  'platform_admin',
  'admin',
  'owner',
  'principal',
];

/** Backup codes are tenant rows: refuse (403) rather than insert a NULL tenant. */
export function mfaTenantId(req: Request): string {
  return requireTenantId((req.user as { tenant_id?: string })?.tenant_id);
}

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
  const rows = await prisma.$queryRaw<
    Array<{ user_id: string; role: string; organization_id: string | null }>
  >`
    SELECT user_id, role, organization_id FROM user_roles
    WHERE user_id IN (${callerId}::uuid, ${userId}::uuid)
      AND (tenant_id = ${tenantId}::uuid OR tenant_id IS NULL)`;
  // INV-AUTHZ-350: the actor's platform label needs a live operator grant.
  // Target rows stay whole: they only ever make the ceiling stricter.
  const actorRows = roleRowsAuthorizingCapabilities(
    await withoutUnprovenPlatformLabels(
      prisma,
      callerId,
      rows.filter((row) => row.user_id === callerId),
    ),
    MFA_VERIFY_ADMIN_ROLES,
  );
  if (actorRows.length === 0) {
    throw new ForbiddenException('Cannot verify MFA for another user');
  }
  const targetRows = rows.filter((row) => row.user_id === userId);
  if (targetRows.length === 0) {
    throw new ForbiddenException('Cannot verify MFA for another user');
  }

  const actorScope = scopeFromRoleRows(actorRows);
  const targetOrganizations = new Set(
    targetRows.map((row) => row.organization_id ?? null),
  );
  // MFA changes the whole identity. A school-scoped recovery admin may act
  // only when every target role identifies one unambiguous school. NULL or
  // multi-school identities require an explicit tenant-wide elevated row.
  if (
    !actorScope.tenantWide &&
    (targetOrganizations.size !== 1 || targetOrganizations.has(null))
  ) {
    throw new ForbiddenException('Cannot verify MFA for another user');
  }
  for (const { role, organization_id } of targetRows) {
    if (!scopeCoversOrganization(actorScope, organization_id)) {
      throw new ForbiddenException('Cannot verify MFA for another user');
    }
    const actorRoles = rolesEffectiveInOrganization(actorRows, organization_id);
    assertActorCanMutateRole(actorRoles, role);
  }
}
