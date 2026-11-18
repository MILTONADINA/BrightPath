import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * A deployment target carries a handful of STAGED/ENABLED profile activations.
 * The snapshot decides which profile admits production traffic, so a
 * truncated read would silently drop an activation from that decision. More
 * than this many live activations is refused (fail closed), never truncated.
 */
export const LIVE_ACTIVATION_CEILING = 100;

export function assertWithinLiveActivationCeiling(count: number): void {
  if (count > LIVE_ACTIVATION_CEILING) {
    throw new DomainException(
      ErrorCode.INTERNAL_ERROR,
      `A deployment target has more than ${LIVE_ACTIVATION_CEILING} live release activations; refusing a partial release-authority snapshot.`,
      { ceiling: LIVE_ACTIVATION_CEILING, observed: count },
    );
  }
}
