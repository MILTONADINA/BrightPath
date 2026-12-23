import type { Prisma } from '@prisma/client';

/**
 * Conversations carry no school column, so a group's school is its creator's
 * own school in this tenant; `null` when that cannot be derived.
 */
export async function groupSchoolId(
  prisma: Pick<Prisma.TransactionClient, 'profiles'>,
  tenantId: string,
  creatorId: string,
): Promise<string | null> {
  const profile = await prisma.profiles.findFirst({
    where: { id: creatorId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  return profile?.organization_id ?? null;
}

/**
 * features/feature-31 FR-029 rule 4: one audit row per member added or removed
 * (who acted, whom, when), written in the membership change's own transaction.
 */
export async function recordMembershipChanges(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  change: {
    tenantId: string;
    organizationId: string | null;
    conversationId: string;
    actorId: string;
    action: 'add' | 'remove';
    memberIds: readonly string[];
  },
): Promise<void> {
  if (change.memberIds.length === 0) return;
  await tx.audit_logs.createMany({
    data: change.memberIds.map((memberId) => ({
      tenant_id: change.tenantId,
      school_id: change.organizationId,
      user_id: change.actorId,
      action: `conversation.member.${change.action}`,
      resource_type: 'conversation',
      resource_id: change.conversationId,
      status: 'success',
      changes: { member_user_id: memberId },
    })),
  });
}
