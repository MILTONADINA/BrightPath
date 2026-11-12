import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { APP_ROLES } from './app-roles';
import { endTenantAssuranceInTransaction } from '../security/factor-removal-revocation.helper';
import { assertActivePrincipalMember } from '../common/principal-transfer-member.guard';
import { bumpPrincipalAuthority } from '../tenancy-lifecycle/authority-generation-bump.helper';

export const TRANSFERABLE_PRINCIPAL_ROLES = [
  APP_ROLES.PRINCIPAL,
  APP_ROLES.TVET_PRINCIPAL,
] as const;

export type TransferablePrincipalRole =
  (typeof TRANSFERABLE_PRINCIPAL_ROLES)[number];

export interface TransferablePrincipalAssignment {
  id: string;
  role: TransferablePrincipalRole;
  organization_id: string | null;
}

type RoleLookupClient = Pick<Prisma.TransactionClient, 'user_roles'>;
type RoleTransferClient = Pick<
  Prisma.TransactionClient,
  'user_roles' | '$queryRaw' | 'audit_logs'
>;

function isTransferableRole(role: string): role is TransferablePrincipalRole {
  return (TRANSFERABLE_PRINCIPAL_ROLES as readonly string[]).includes(role);
}

/** Resolve a full-principal assignment, never a deputy substring match. */
export async function resolveTransferablePrincipalAssignment(
  prisma: RoleLookupClient,
  tenantId: string,
  userId: string,
): Promise<TransferablePrincipalAssignment> {
  const assignment = await prisma.user_roles.findFirst({
    where: {
      user_id: userId,
      tenant_id: tenantId,
      role: { in: [...TRANSFERABLE_PRINCIPAL_ROLES] },
    },
    select: { id: true, role: true, organization_id: true },
    orderBy: [{ role: 'asc' }, { created_at: 'asc' }, { id: 'asc' }],
  });
  const role = assignment?.role;
  if (!assignment || !role || !isTransferableRole(role)) {
    throw new BadRequestException(
      'Source user is not currently a principal of this tenant',
    );
  }
  return { ...assignment, role };
}

/** Move the exact resolved assignment; any concurrent source change aborts. */
export async function transferResolvedPrincipalAssignment(
  tx: RoleTransferClient,
  tenantId: string,
  fromUserId: string,
  toUserId: string,
  assignment: TransferablePrincipalAssignment,
): Promise<void> {
  await assertActivePrincipalMember(tx, tenantId, toUserId, 'Target');
  const revoked = await tx.user_roles.deleteMany({
    where: {
      id: assignment.id,
      user_id: fromUserId,
      tenant_id: tenantId,
      role: assignment.role,
      organization_id: assignment.organization_id,
    },
  });
  if (revoked.count !== 1) {
    throw new BadRequestException(
      'Source principal role changed before the transfer completed',
    );
  }
  // Feature 42 FR-016: the source principal's role removal ends its
  // tenant-scope assurance in the same transaction.
  await endTenantAssuranceInTransaction(tx as Prisma.TransactionClient, {
    userId: fromUserId,
    tenantId,
  });
  // FR-003: the source principal's moved assignment stops authorizing now.
  await bumpPrincipalAuthority(tx, {
    tenantId,
    principalId: fromUserId,
    reason: 'ASSIGNMENT',
    actorUserId: null,
  });
  await tx.user_roles.create({
    data: {
      user_id: toUserId,
      tenant_id: tenantId,
      role: assignment.role,
      organization_id: assignment.organization_id,
    },
  });
}
