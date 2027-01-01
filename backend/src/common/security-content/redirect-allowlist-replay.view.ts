/**
 * Feature 33 FR-032: a stored answer passes the same live read as the act. The
 * route guards have asked the live grant and roster duty again; here the
 * session's second factor is read again before anything stored is returned.
 */
import { loadSessionElevation } from '../../auth/mfa-session-proof.helper';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import type { ReplayView } from '../interceptors/idempotency.interceptor';

export const redirectReplayedWhileProven: ReplayView = async (
  prisma,
  _tenantId,
  cached,
  context,
) => {
  const user = context?.switchToHttp().getRequest<AuthenticatedRequest>().user;
  const proven =
    !!user?.sub &&
    (await loadSessionElevation(prisma, user.sub, user.sessionId ?? null));
  if (!proven) {
    throw new DomainException(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'Confirm your second factor, then try again',
    );
  }
  return cached;
};
