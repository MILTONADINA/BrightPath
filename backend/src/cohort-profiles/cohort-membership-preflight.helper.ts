import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  requireDrafter,
  requireApprover,
} from './cohort-profile-lifecycle.helper';
import type { CohortProfileLifecycleAuthorityPort } from './cohort-profile-lifecycle.port';
import {
  COHORT_MEMBERSHIP_DRAFT_DUTY,
  COHORT_MEMBERSHIP_PUBLISH_DUTY,
} from './cohort-membership-duties';
import {
  requireStepUp,
  type DutyStepUp,
} from './cohort-membership-step-up.helper';

/** Only for read-only preconditions. Never wrap insertion, audit or commit. */
export async function beforeMembershipEffect<T>(
  read: () => Promise<T>,
): Promise<T> {
  try {
    return await read();
  } catch (error) {
    const refusal =
      error instanceof DomainException
        ? error
        : new DomainException(
            ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
            'Membership authority could not be verified.',
          );
    throw Object.assign(refusal, { provenNoEffect: true });
  }
}

export function membershipCheck(
  authority: CohortProfileLifecycleAuthorityPort,
  stepUp: DutyStepUp,
  actor: string,
  request: Request | undefined,
  action: 'draft' | 'publish',
) {
  const draft = action === 'draft';
  const check = draft ? requireDrafter : requireApprover;
  const duty = draft
    ? COHORT_MEMBERSHIP_DRAFT_DUTY
    : COHORT_MEMBERSHIP_PUBLISH_DUTY;
  return (tx?: Prisma.TransactionClient) =>
    beforeMembershipEffect(async () => {
      await check(authority, 'release.cohort_membership', actor, tx);
      await requireStepUp(stepUp, actor, duty, request, tx);
    });
}

export async function newestMembershipDraft(
  db: Pick<Prisma.TransactionClient, 'cohort_membership_drafts'>,
  draft: { id: string; tenant_id: string; cohort_key: string },
) {
  const newest = await db.cohort_membership_drafts.findFirst({
    where: { tenant_id: draft.tenant_id, cohort_key: draft.cohort_key },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    select: { id: true },
  });
  return newest?.id === draft.id;
}
