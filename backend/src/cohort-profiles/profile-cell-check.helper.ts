/** The live authority of one profile cell write, and the key's write order. */
import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import type { DutyRuleActor } from '../auth/duty-conflicts/duty-rules.types';
import { beforeMembershipEffect } from './cohort-membership-preflight.helper';
import {
  requireApprover,
  requireDrafter,
  requireOperator,
} from './cohort-profile-lifecycle.helper';
import type {
  CohortProfileLifecycleAuthorityPort,
  ProfileCellOperatorAuthority,
} from './cohort-profile-lifecycle.port';

/** Asked before a replay, and again after the lock in the writing transaction. */
export function profileCellCheck(
  authority: CohortProfileLifecycleAuthorityPort,
  operator: ProfileCellOperatorAuthority,
  actor: DutyRuleActor,
  request: Request | undefined,
  action: 'draft' | 'publish',
) {
  const named = action === 'draft' ? requireDrafter : requireApprover;
  return (tx?: Prisma.TransactionClient) =>
    beforeMembershipEffect(async () => {
      await named(authority, 'release.profile_cells', actor.principalId, tx);
      await requireOperator(operator, actor, 'write', request, tx);
    });
}

/**
 * One writer of a profile key at a time. The transaction stays READ COMMITTED,
 * so every read after the lock sees what ended while it waited.
 */
export async function lockProfileKey(
  tx: Prisma.TransactionClient,
  profileKey: string,
): Promise<void> {
  const key = `profile.cells:${profileKey}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
}

/** Only the newest draft of a key can be published. */
export async function newestCellDraft(
  tx: Prisma.TransactionClient,
  draft: { id: string; profile_key: string },
): Promise<boolean> {
  const newest = await tx.profile_cell_drafts.findFirst({
    where: { profile_key: draft.profile_key },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    select: { id: true },
  });
  return newest?.id === draft.id;
}
