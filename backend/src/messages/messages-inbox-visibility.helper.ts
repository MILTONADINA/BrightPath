import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  hiddenCounterpartIds,
  VISIBILITY_LOOKUP_CAP,
  type HiddenCounterparts,
} from './message-visibility.helper';

/**
 * features/feature-09 FR-001 (BP-BLUEPRINT-0284-R03-AC-001) on the legacy
 * `messages` / `message_recipients` inbox. Resolves the counterparts hidden from the
 * viewer (active block either way, or a relationship that no longer authorizes them)
 * among the counterparts the read could return. Every query is tenant-predicated; the
 * legacy tables carry no school id, so the school predicate is the one inside the
 * relationship check. An overflowing candidate lookup is reported as incomplete.
 */
export async function hiddenLegacyInboxCounterparts(
  prisma: PrismaService,
  tenantId: string,
  viewerId: string,
  args: {
    /** Extra predicate on the viewer's received messages (search term, unread). */
    received: Prisma.messagesWhereInput;
    receivedRecipient?: Prisma.message_recipientsWhereInput;
    /** Extra predicate on the viewer's sent messages; omit to skip sent messages. */
    sent?: Prisma.messagesWhereInput;
  },
): Promise<HiddenCounterparts> {
  const senders = await prisma.messages.findMany({
    where: {
      tenant_id: tenantId,
      AND: [args.received],
      message_recipients: {
        some: {
          recipient_id: viewerId,
          deleted_at: null,
          ...(args.receivedRecipient ?? {}),
        },
      },
    },
    select: { sender_id: true },
    distinct: ['sender_id'],
    take: VISIBILITY_LOOKUP_CAP + 1,
  });
  const recipients = args.sent
    ? await prisma.message_recipients.findMany({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          messages: {
            tenant_id: tenantId,
            sender_id: viewerId,
            AND: [args.sent],
          },
        },
        select: { recipient_id: true },
        distinct: ['recipient_id'],
        take: VISIBILITY_LOOKUP_CAP + 1,
      })
    : [];
  const candidates = [
    ...new Set([
      ...senders.map((row) => row.sender_id),
      ...recipients.map((row) => row.recipient_id),
    ]),
  ];
  const overflow =
    senders.length > VISIBILITY_LOOKUP_CAP ||
    recipients.length > VISIBILITY_LOOKUP_CAP;
  const result = await hiddenCounterpartIds(
    prisma,
    tenantId,
    viewerId,
    overflow ? [] : candidates,
  );
  return overflow ? { hidden: result.hidden, complete: false } : result;
}

/**
 * Where fragment over legacy `messages`: no hidden sender, and at least one visible
 * recipient (a sent message addressed only to hidden counterparts drops out; a
 * received message always keeps the viewer's own row).
 */
export function legacyVisibleMessageWhere(
  hidden: readonly string[],
): Prisma.messagesWhereInput {
  return {
    sender_id: { notIn: [...hidden] },
    message_recipients: {
      some: { deleted_at: null, recipient_id: { notIn: [...hidden] } },
    },
  };
}
