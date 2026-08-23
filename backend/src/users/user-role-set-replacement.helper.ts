import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeRole } from '../auth/app-roles';
import { assertOwnerRemainsAfterUserRemoval } from '../auth/tenant-owner-continuity.guard';
import {
  resolveActorRoleRows,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import {
  assertActorCanMutateRoleInOrganization,
  resolveGrantOrganizationId,
  roleRowWriteScopeWhere,
} from '../auth/role-grant-scope.helper';

export interface UserAccountProfilePatch {
  full_name?: string;
  email?: string;
  phone?: string;
}

interface ReplacementInput {
  prisma: PrismaService;
  tenantId: string;
  userId: string;
  actorUserId: string;
  desired: string[];
  profile?: UserAccountProfilePatch;
}

const MAX_SERIALIZABLE_ATTEMPTS = 3;

function canonicalStoredRole(role: string): string {
  const normalized = normalizeRole(role);
  if (!normalized)
    throw new BadRequestException(`Invalid stored role: ${role}`);
  return normalized;
}

function isRetryableSerializationError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { code?: string; meta?: { code?: string } };
  return candidate.code === 'P2034' || candidate.meta?.code === '40001';
}

async function replaceInsideTransaction(
  tx: Prisma.TransactionClient,
  input: Omit<ReplacementInput, 'prisma'>,
) {
  const { tenantId, userId, actorUserId, desired, profile } = input;
  await tx.$executeRaw(Prisma.sql`
    SELECT pg_advisory_xact_lock(
      hashtext('brightpath-user-role-set'),
      hashtext(${`${tenantId}:${userId}`})
    )
  `);

  const target = await tx.profiles.findFirst({
    where: { id: userId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!target) throw new NotFoundException('User not found in tenant');

  // INV-TENANCY-002: the actor's authority is read WITH the school each row
  // belongs to. The replacement then happens inside that school only: a
  // school-A admin must not delete school B's rows, and must not mint the
  // tenant-wide (organization_id NULL) grant, which would widen their own
  // authority from one school to every school in the tenant.
  const actorRows = await resolveActorRoleRows(tx, tenantId, actorUserId);
  const actorScope = scopeFromRoleRows(actorRows);
  const writeOrganizationId = resolveGrantOrganizationId(actorScope);
  const writeScope = roleRowWriteScopeWhere(actorScope);

  const currentRows = await tx.user_roles.findMany({
    // prisma-scan-allow-unbounded: one user's roles in one tenant. A `take`
    // here would DROP a held role from an authorization decision — the actor
    // could lose the role that permits the change, or the target could keep a
    // privileged role the replacement was meant to revoke. Truncation is the
    // security bug, not the protection.
    where: { user_id: userId, tenant_id: tenantId, ...writeScope },
    select: { role: true },
  });
  const current = new Set(
    currentRows.map((row) => canonicalStoredRole(row.role)),
  );
  const desiredSet = new Set(desired);
  const toAdd = desired.filter((role) => !current.has(role));
  const toRemove = [...current].filter((role) => !desiredSet.has(role));
  const rawRolesToRemove = currentRows
    .filter((row) => toRemove.includes(canonicalStoredRole(row.role)))
    .map((row) => row.role);

  for (const role of new Set([...toAdd, ...toRemove])) {
    assertActorCanMutateRoleInOrganization(
      actorRows,
      writeOrganizationId,
      role,
    );
  }

  if (toRemove.some((role) => role === 'owner') && !desiredSet.has('owner')) {
    await assertOwnerRemainsAfterUserRemoval(tx, tenantId, userId);
  }

  if (profile) {
    await tx.profiles.updateMany({
      where: { id: userId, tenant_id: tenantId },
      data: {
        ...(profile.full_name !== undefined && {
          full_name: profile.full_name,
        }),
        ...(profile.email !== undefined && { email: profile.email }),
        ...(profile.phone !== undefined && { phone: profile.phone }),
        updated_at: new Date(),
      },
    });
  }
  if (rawRolesToRemove.length > 0) {
    await tx.user_roles.deleteMany({
      where: {
        user_id: userId,
        tenant_id: tenantId,
        ...writeScope,
        role: { in: rawRolesToRemove },
      },
    });
  }
  if (toAdd.length > 0) {
    await tx.user_roles.createMany({
      data: toAdd.map((role) => ({
        user_id: userId,
        tenant_id: tenantId,
        organization_id: writeOrganizationId,
        role,
      })),
      skipDuplicates: true,
    });
  }

  const [updatedProfile, updatedRows] = await Promise.all([
    tx.profiles.findFirst({ where: { id: userId, tenant_id: tenantId } }),
    tx.user_roles.findMany({
      // prisma-scan-allow-unbounded: the post-write role set returned to the
      // caller. A cap would report a user as holding fewer roles than they do,
      // so the UI would show a role as revoked while it is still live.
      where: { user_id: userId, tenant_id: tenantId, ...writeScope },
      select: {
        id: true,
        role: true,
        tenant_id: true,
        organization_id: true,
      },
    }),
  ]);
  // Deduplicate on (role, school): the same role held in two schools is two
  // distinct grants, and collapsing them would hide one school's row.
  const seen = new Set<string>();
  const roles = updatedRows.flatMap((row) => {
    const role = canonicalStoredRole(row.role);
    const key = `${role}::${row.organization_id ?? ''}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ ...row, role }];
  });
  return { profile: updatedProfile, roles };
}

export async function replaceUserRoleSet(input: ReplacementInput) {
  for (let attempt = 1; attempt <= MAX_SERIALIZABLE_ATTEMPTS; attempt += 1) {
    try {
      return await input.prisma.$transaction(
        (tx) => replaceInsideTransaction(tx, input),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        attempt === MAX_SERIALIZABLE_ATTEMPTS ||
        !isRetryableSerializationError(error)
      ) {
        throw error;
      }
    }
  }
  throw new Error('Unreachable role replacement retry state');
}
