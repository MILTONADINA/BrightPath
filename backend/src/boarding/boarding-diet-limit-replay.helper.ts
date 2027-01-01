import { NotFoundException } from '@nestjs/common';
import type { Request } from 'express';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import { findCurrentDietLimitGuardian } from './boarding-diet-limit-authority.helper';

/**
 * A stored answer names a learner and a diet limit: it is given again only to
 * a person who is still that learner's current guardian.
 */
export const dietLimitReplayView: ReplayView = async (
  prisma,
  tenantId,
  cached,
  request,
) => {
  const userId = (request as Request & { user?: { sub?: string } }).user?.sub;
  // The stored body is the response envelope, or the bare view.
  const body = cached as { data?: unknown } | null;
  const learnerId = ((body?.data ?? body) as { learner_id?: unknown } | null)
    ?.learner_id;
  if (
    !tenantId ||
    !userId ||
    typeof learnerId !== 'string' ||
    !(await findCurrentDietLimitGuardian(prisma, tenantId, userId, learnerId))
  ) {
    throw new NotFoundException('Learner not found');
  }
  return cached;
};
