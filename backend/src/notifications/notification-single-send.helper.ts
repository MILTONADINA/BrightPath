import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { NotificationDeliveryService } from './notification-delivery.service';
import { listAuthorizedRelationshipConversationRecipientIds } from '../messages/conversation-recipient-directory.helper';

/**
 * Metadata keys the server owns. A route caller's `data`/`metadata` may never
 * set them: `type`/`assessment_id` would forge a grade-release completion row
 * (suppressing the genuine release push) or a mobile deep-link type, and
 * `origin`/`sender_id`/`original_channels`/`channelLabel` are attribution the
 * delivery layer stamps itself (SEC-F2).
 */
const SERVER_OWNED_METADATA_KEYS = new Set([
  'type',
  'assessment_id',
  'origin',
  'sender_id',
  'original_channels',
  'channelLabel',
]);

export function stripServerOwnedMetadata(
  data: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!data) return undefined;
  return Object.fromEntries(
    Object.entries(data).filter(
      ([key]) => !SERVER_OWNED_METADATA_KEYS.has(key),
    ),
  );
}

export interface SingleSendInput {
  tenantId: string;
  /** SEC-F2: the authenticated human sender (JWT sub); recorded on the row. */
  senderId: string;
  userId: string;
  title: string;
  message: string;
  channelLabel?: string;
  data?: Record<string, unknown>;
}

/**
 * Create one route-originated notification. The route's capability guard
 * (communication.message.send, FR-024) has already run; this adds the
 * relationship-resolved audience the communication module enforces, so a
 * granted sender still reaches only a recipient their school relationship
 * authorizes (or themselves). Delivery is attributed to the human sender and
 * never carries system SMS governance.
 */
export async function createSingleNotification(
  prisma: PrismaService,
  delivery: NotificationDeliveryService,
  input: SingleSendInput,
): Promise<{ success: boolean }> {
  // Recipient must belong to the caller's tenant (code-enforced — Prisma
  // bypasses RLS). Uniform 404 on miss avoids a cross-tenant PII oracle for
  // arbitrary client UUIDs, mirroring the bulk path's filter (R45-01).
  const recipient = await prisma.profiles.findFirst({
    where: { id: input.userId, tenant_id: input.tenantId },
    select: { id: true },
  });
  if (!recipient) throw new NotFoundException('Recipient not found');

  // SEC-F2: relationship-resolved audience (same probe the conversation send
  // policy uses). An unresolvable relationship denies by default.
  if (input.userId !== input.senderId) {
    const authorized = await listAuthorizedRelationshipConversationRecipientIds(
      prisma,
      input.tenantId,
      input.senderId,
      [input.userId],
    );
    if (!authorized.includes(input.userId)) {
      throw new ForbiddenException(
        'The recipient is outside your authorized school relationship',
      );
    }
  }

  // Idempotency: collapse a double-submit — short-circuit an identical
  // notification recorded for this recipient within the last 60s.
  const recent = await prisma.notifications.findFirst({
    where: {
      tenant_id: input.tenantId,
      recipient_id: input.userId,
      subject: input.title,
      body: input.message,
      status: { in: ['sent', 'delivered', 'read'] },
      created_at: { gte: new Date(Date.now() - 60_000) },
    },
    select: { id: true },
  });
  if (recent) return { success: true };
  const channel: 'push' | 'email' | 'sms' =
    input.channelLabel === 'email'
      ? 'email'
      : input.channelLabel === 'sms' || input.channelLabel === 'whatsapp'
        ? 'sms'
        : 'push';
  const outcome = await delivery.sendNotification({
    tenantId: input.tenantId,
    userId: input.userId,
    title: input.title,
    message: input.message,
    type: 'info',
    channels: [channel],
    data: {
      ...stripServerOwnedMetadata(input.data),
      channelLabel: input.channelLabel,
    },
    sender: { actorId: input.senderId },
  });
  return { success: outcome === 'sent' };
}
