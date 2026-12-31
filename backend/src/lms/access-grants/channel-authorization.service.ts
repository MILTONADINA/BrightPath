import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { LmsChannel } from '../../common/graph-lms-offline-experience-policy-helper';

/** J191 / A5: neither channel has owner/provider/legal admission. No writer. */
export class LmsChannelAuthorizationService {
  decide(channel: LmsChannel): never {
    throw new DomainException(
      ErrorCode.LMS_OFFLINE_CHANNEL_DENIED,
      'This channel is not available.',
      { channel, reason: 'owner_decision_required' },
    );
  }
}
