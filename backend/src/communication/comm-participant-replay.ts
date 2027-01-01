import { ForbiddenException } from '@nestjs/common';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { assertReplayingParticipant } from './comm-participant.helper';
import { StoredCommCapabilityGrants } from './outbox/comm-stored-grants';

/** FR-024.e: an Idempotency-Key replay is answered only to a current holder. */
export const ReplayedToParticipant = () =>
  ReplayedThrough(async (prisma, _tenantId, stored, context) => {
    if (!context) throw new ForbiddenException();
    await assertReplayingParticipant(
      prisma,
      new StoredCommCapabilityGrants(prisma),
      context.switchToHttp().getRequest(),
    );
    return stored;
  });
