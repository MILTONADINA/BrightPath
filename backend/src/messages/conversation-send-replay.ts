import { ForbiddenException } from '@nestjs/common';
import { assertReplayingParticipant } from '../communication/comm-participant.helper';
import { StoredCommCapabilityGrants } from '../communication/outbox/comm-stored-grants';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { messageReplayView } from './message-replay-view.helper';

/**
 * features/feature-09 FR-024.f: an Idempotency-Key replay of a send is answered
 * only to a sender who still holds the send capability, and the stored message
 * is shown as it may be shown now.
 */
export const ReplayedSend = () =>
  ReplayedThrough(async (prisma, tenantId, stored, context) => {
    if (!context) throw new ForbiddenException();
    await assertReplayingParticipant(
      prisma,
      new StoredCommCapabilityGrants(prisma),
      context.switchToHttp().getRequest(),
    );
    return messageReplayView(prisma, tenantId, stored, context);
  });
