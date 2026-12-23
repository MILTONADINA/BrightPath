import type { PrismaService } from '../prisma/prisma.service';
import type { MessageResponseDto } from './dto/message-response.dto';
import {
  moderatedMessageIds,
  projectMessagesForViewer,
} from './message-visibility.helper';
import {
  MODERATED_CONTENT_TYPE,
  type MessagesConversationsService,
} from './messages-conversations.service';

/**
 * features/feature-09 "FR-006 every reader of a restricted message": the reads
 * that are not a history page. Each uses the same restriction decision as
 * history, so an undecidable lookup withholds. Nothing stored is changed.
 */

/** A stored row as the response history would give for it now. */
export async function messageView(
  prisma: PrismaService,
  conversations: Pick<MessagesConversationsService, 'toMessageResponse'>,
  stored: Record<string, unknown> & { id: string },
  tenantId: string,
): Promise<MessageResponseDto> {
  const [view] = await projectMessagesForViewer(
    prisma,
    tenantId,
    [stored],
    (row, moderated) =>
      conversations.toMessageResponse(row, tenantId, moderated),
  );
  return view;
}

/** A raw message row without its body or file identity. */
function withheldRow<T extends { attachments: unknown }>(row: T) {
  const attachments = row.attachments as { clientMessageId?: unknown } | null;
  return {
    ...row,
    content: '',
    message_type: MODERATED_CONTENT_TYPE,
    attachments: { clientMessageId: attachments?.clientMessageId },
  };
}

/**
 * Raw last-message rows of a list, by message id. An unrestricted row is the
 * stored row; a restricted one carries no body and no file identity.
 */
export async function lastMessagePreviews<
  T extends { id: string; attachments: unknown },
>(
  prisma: PrismaService,
  tenantId: string,
  rows: readonly T[],
): Promise<ReadonlyMap<string, unknown>> {
  const views = await projectMessagesForViewer(
    prisma,
    tenantId,
    rows,
    (row, moderated) => Promise.resolve(moderated ? withheldRow(row) : row),
  );
  return new Map(views.map((view) => [view.id, view]));
}

/** The items as they are, or with `field` emptied while the message is restricted. */
export async function withheldWhileRestricted<
  K extends string,
  T extends Record<K, string | null>,
>(
  prisma: PrismaService,
  tenantId: string,
  messageId: string,
  field: K,
  items: T[],
): Promise<T[]> {
  if (items.length === 0) return items;
  const moderated = await moderatedMessageIds(prisma, tenantId, [messageId]);
  if (!moderated.has(messageId)) return items;
  return items.map((item) => ({ ...item, [field]: '' }));
}
