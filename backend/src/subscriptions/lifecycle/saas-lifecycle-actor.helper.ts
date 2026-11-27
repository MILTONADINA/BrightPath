import type { Request } from 'express';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { LifecycleActor } from './saas-lifecycle-store.helper';

/** Feature 93: actor from the authenticated principal (never from the body). */
export function lifecycleActor(
  req: Request,
  kind: LifecycleActor['kind'],
): LifecycleActor {
  const userId = req.user?.sub ?? null;
  if (!userId) {
    throw new DomainException(
      ErrorCode.AUTH_TOKEN_INVALID,
      'No authenticated actor',
    );
  }
  return { userId, kind };
}
