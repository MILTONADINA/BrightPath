import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { NotificationService } from '../notifications/notification.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { ConversationSendPolicyService } from './conversation-send-policy.service';
import { loadConversationRecipientIds } from './messages-participant-read.helper';

/**
 * INV-AUTHZ-014 / features/feature-31 FR-029: membership is delivery intent, not
 * authority to contact somebody. The recipients read BEFORE the send policy
 * decides are the ones it covers. Nobody else may receive the message.
 */

interface AudienceScope {
  conversationId: string;
  senderId: string;
  tenantId: string;
}

/**
 * Reads the covered recipients, then asks the send policy. The daily slot is not
 * claimed here: the limit is handed back so the insert transaction claims it and
 * a refused send gives it up with everything else.
 */
export async function admitSend(
  prisma: PrismaService,
  policy: Pick<ConversationSendPolicyService, 'assertCanSend'>,
  { conversationId, senderId, tenantId }: AudienceScope,
): Promise<{ covered: ReadonlySet<string>; dailyLimit?: number }> {
  const covered = new Set(
    await loadConversationRecipientIds(
      prisma,
      conversationId,
      senderId,
      tenantId,
    ),
  );
  let dailyLimit: number | undefined;
  await policy.assertCanSend(conversationId, senderId, tenantId, (limit) => {
    dailyLimit = limit;
  });
  return { covered, dailyLimit };
}

/**
 * A retryable 409 raised inside the send transaction, so nothing of the send is
 * committed. The marker lets IdempotencyInterceptor release the key.
 */
class MembershipChangedDuringSend extends DomainException {
  readonly provenNoEffect = true as const;
}

/**
 * Refuses the insert when an active member is not covered. Run it after the
 * insert, so it sees every member the insert trigger saw. One array parameter
 * keeps any audience size inside the bind limit.
 */
export async function assertNoUncoveredMember(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  { conversationId, senderId, tenantId }: AudienceScope,
  covered: ReadonlySet<string>,
): Promise<void> {
  const uncovered = await tx.$queryRaw<unknown[]>(Prisma.sql`
    SELECT 1 AS found
      FROM conversation_participants
     WHERE conversation_id = ${conversationId}::uuid
       AND tenant_id = ${tenantId}::uuid
       AND left_at IS NULL
       AND user_id <> ALL(${[senderId, ...covered]}::uuid[])
     LIMIT 1
  `);
  if (uncovered.length === 0) return;
  throw new MembershipChangedDuringSend(
    ErrorCode.STATE_CONFLICT,
    'The conversation membership changed while sending. Try again.',
    { conversationId },
  );
}

/** The push fan-out reads members again; one who joined since gets no preview. */
export function pushOnlyTo(
  notifications: Pick<NotificationService, 'sendNotification'>,
  covered?: ReadonlySet<string>,
): Pick<NotificationService, 'sendNotification'> {
  if (!covered) return notifications;
  return {
    sendNotification: (notification) =>
      covered.has(notification.userId)
        ? notifications.sendNotification(notification)
        : Promise.resolve('suppressed'),
  };
}
