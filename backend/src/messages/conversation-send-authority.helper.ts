import type { Prisma } from '@prisma/client';
import { ActingSchoolCapabilities } from '../auth/role-grants/acting-school-capability.helper';
import { ownRequestOf } from '../auth/role-grants/session-second-factor';
import {
  commParticipantOf,
  NO_PARTICIPANT_SCHOOL,
} from '../communication/comm-participant.helper';
import {
  requireCommCapability,
  type CommCapabilityGrantSource,
} from '../communication/outbox/comm-capability-grants';
import { beforeWrite } from '../common/errors/before-write.helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * features/feature-09 FR-024.f: sending asks the stored
 * `communication.message.send` of the school the session acts in, taken from
 * the session alone. Outside the sender's own request there is no school, so
 * the stored grants refuse. `within` reads the grant and the second factor
 * again on the writing transaction.
 */
export async function requireConversationSender(
  grants: CommCapabilityGrantSource,
  prisma: PrismaService,
  tenantId: string,
  senderId: string,
  within?: Prisma.TransactionClient,
): Promise<void> {
  const request = ownRequestOf(senderId);
  const caller = request
    ? await commParticipantOf(
        new ActingSchoolCapabilities(prisma, request),
        request,
      )
    : NO_PARTICIPANT_SCHOOL;
  await beforeWrite(() =>
    requireCommCapability(
      grants,
      {
        tenantId,
        organizationId: caller.schoolId,
        actorId: senderId,
        capability: 'communication.message.send',
        ...(caller.sessionId ? { sessionId: caller.sessionId } : {}),
      },
      within,
    ),
  );
}
