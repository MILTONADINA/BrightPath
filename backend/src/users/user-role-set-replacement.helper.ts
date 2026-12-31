import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { endTenantAssuranceInTransaction } from '../security/factor-removal-revocation.helper';
import { normalizeRole } from '../auth/app-roles';
import { assertOwnerRemainsAfterUserRemoval } from '../auth/tenant-owner-continuity.guard';
import { scopeFromRoleRows } from '../common/organization-scope.helper';
import {
  assertActorCanMutateRoleInOrganization,
  resolveGrantOrganizationId,
} from '../auth/role-grant-scope.helper';
import { resolveUserRoleAdminRows } from './user-role-admin-authority.helper';
import { profileOrganizationAuthorityWhere } from './users-profile-organization-scope.helper';
import { withUserRoleMembershipTransaction } from './user-role-membership-transaction.helper';
import { assertUnchangedProfileEmail } from './users-profile-email-identity.helper';
import { bumpPrincipalAuthority } from '../tenancy-lifecycle/authority-generation-bump.helper';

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
  organizationId?: string;
  profile?: UserAccountProfilePatch;
  /**
   * The roles the screen showed when the person edited it. With it, only the
   * ticks they changed are written, against the rows stored now.
   */
  shown?: string[];
}

function canonicalStoredRole(role: string): string {
  const normalized = normalizeRole(role);
  if (!normalized)
    throw new BadRequestException(`Invalid stored role: ${role}`);
  return normalized;
}

async function replaceInsideTransaction(
  tx: Prisma.TransactionClient,
  input: Omit<ReplacementInput, 'prisma'>,
) {
  const { tenantId, userId, actorUserId, desired, organizationId, profile } =
    input;
  const shown = input.shown && new Set(input.shown);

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
  const actorRows = await resolveUserRoleAdminRows(tx, tenantId, actorUserId);
  const actorScope = scopeFromRoleRows(actorRows);
  // The target PROFILE is in the same school boundary as the role rows: an
  // actor may not read or rewrite a sibling school's profile by id, even when
  // the delta is empty. A miss is a 404, identical to "no such user".
  const profileScope = profileOrganizationAuthorityWhere(actorScope);
  const inScope = await tx.profiles.findFirst({
    where: { id: userId, tenant_id: tenantId, ...profileScope },
    select: { id: true, email: true },
  });
  if (!inScope) throw new NotFoundException('User not found in tenant');
  // INV-TENANCY-026: the sign-in email cannot change through the directory.
  const signInEmail = assertUnchangedProfileEmail(
    inScope.email,
    profile?.email,
  );
  const writeOrganizationId = resolveGrantOrganizationId(
    actorScope,
    organizationId,
  );
  // A complete desired list is complete for ONE explicit grant namespace.
  // Never diff it against rows from a sibling school the UI did not display.
  const writeScope = { organization_id: writeOrganizationId };
  // A tenant-wide actor's screen merges every school's roles, so an untick is
  // taken from each place the role was read, not only the tenant-wide rows.
  const merged = shown !== undefined && writeOrganizationId === null;
  const removalScope = merged ? {} : writeScope;

  const heldRows = await tx.user_roles.findMany({
    // prisma-scan-allow-unbounded: one user's roles in one tenant. A `take`
    // here would DROP a held role from an authorization decision — the actor
    // could lose the role that permits the change, or the target could keep a
    // privileged role the replacement was meant to revoke. Truncation is the
    // security bug, not the protection.
    where: {
      user_id: userId,
      tenant_id: tenantId,
      ...removalScope,
    },
    select: { role: true, organization_id: true },
  });
  const current = new Set(
    heldRows
      .filter((row) => !merged || row.organization_id === null)
      .map((row) => canonicalStoredRole(row.role)),
  );
  const held = new Set(heldRows.map((row) => canonicalStoredRole(row.role)));
  const desiredSet = new Set(desired);
  // A role the screen only showed back is never written: it may since have
  // been removed, or be held in one school rather than tenant-wide.
  const toAdd = desired.filter(
    (role) => !shown?.has(role) && !current.has(role),
  );
  const toRemove = [...held].filter(
    (role) => !desiredSet.has(role) && (shown?.has(role) ?? true),
  );
  const rawRolesToRemove = heldRows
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
      where: { id: userId, tenant_id: tenantId, ...profileScope },
      data: {
        ...(profile.full_name !== undefined && {
          full_name: profile.full_name,
        }),
        ...(signInEmail !== undefined && { email: signInEmail }),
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
        ...removalScope,
        role: { in: rawRolesToRemove },
      },
    });
    // Feature 42 FR-016: role removal ends the tenant-scope assurance.
    await endTenantAssuranceInTransaction(tx, { userId, tenantId });
    // FR-003: removed roles must stop authorizing at the next request.
    await bumpPrincipalAuthority(tx, {
      tenantId,
      principalId: userId,
      reason: 'ROLE',
      actorUserId,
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
    tx.profiles.findFirst({
      where: { id: userId, tenant_id: tenantId, ...profileScope },
    }),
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
  return withUserRoleMembershipTransaction(
    input.prisma,
    input.tenantId,
    input.userId,
    (tx) => replaceInsideTransaction(tx, input),
  );
}
