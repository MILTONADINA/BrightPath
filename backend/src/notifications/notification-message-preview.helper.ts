import {
  findRestrictedMessageIds,
  RESTRICTION_ENFORCE_CAP,
} from '../communication/moderation/comm-moderation-restriction-enforce.helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * features/feature-09 "FR-006 every reader of a restricted message": the stored
 * new-message notification keeps a preview of the body, so every read of it
 * passes through here. A read projection only: no stored row is changed, and a
 * lookup that throws propagates so the stored preview is never returned
 * unchecked.
 */

/** What a notification previews; null when it previews no conversation message. */
interface PreviewSource {
  messageId?: string;
  conversationId?: string;
}

function previewSource(metadata: unknown): PreviewSource | null {
  const data = metadata as Record<string, unknown> | null;
  if (data?.type !== 'message') return null;
  const text = (value: unknown) =>
    typeof value === 'string' ? value : undefined;
  return {
    messageId: text(data.messageId),
    conversationId: text(data.conversationId),
  };
}

/** The ids in lists no longer than one restriction lookup decides. */
function chunks(ids: readonly string[]): string[][] {
  const unique = [...new Set(ids)];
  return Array.from(
    { length: Math.ceil(unique.length / RESTRICTION_ENFORCE_CAP) },
    (_, i) =>
      unique.slice(
        i * RESTRICTION_ENFORCE_CAP,
        (i + 1) * RESTRICTION_ENFORCE_CAP,
      ),
  );
}

/**
 * A notification stored without a message id records only its conversation, so
 * it cannot be told which message it previews: its conversation is withheld
 * while any of its messages is restricted, or when that cannot be decided.
 */
async function restrictedConversations(
  prisma: PrismaService,
  tenantId: string,
  conversationIds: readonly string[],
  now: Date,
): Promise<Set<string>> {
  const withheld = new Set<string>();
  for (const ids of chunks(conversationIds)) {
    const rows = await prisma.comm_moderation_restrictions.findMany({
      where: {
        tenant_id: tenantId,
        scope: 'message',
        conversation_id: { in: ids },
        starts_at: { lte: now },
        expires_at: { gt: now },
      },
      select: { conversation_id: true, message_id: true },
      take: RESTRICTION_ENFORCE_CAP + 1,
    });
    if (rows.length > RESTRICTION_ENFORCE_CAP) {
      ids.forEach((id) => withheld.add(id));
      continue;
    }
    // A restored restriction is lifted: the shared decision says which remain.
    const { restricted } = await findRestrictedMessageIds(
      prisma,
      tenantId,
      rows.map((row) => row.message_id),
      now,
    );
    for (const row of rows) {
      if (restricted.has(row.message_id)) withheld.add(row.conversation_id);
    }
  }
  return withheld;
}

/**
 * The rows as their recipient may currently see them: the body of a message
 * notification is empty while its message is restricted or that is undecided.
 */
export async function withholdRestrictedPreviews<
  T extends { body: string; metadata: unknown },
>(
  prisma: PrismaService,
  tenantId: string,
  rows: readonly T[],
  now: Date = new Date(),
): Promise<T[]> {
  const sources = rows.map((row) => previewSource(row.metadata));
  const messageIds = sources.flatMap((source) => source?.messageId ?? []);
  const restrictedMessages = new Set<string>();
  for (const ids of chunks(messageIds)) {
    // An undecided answer lists every id it was asked about.
    const found = await findRestrictedMessageIds(prisma, tenantId, ids, now);
    found.restricted.forEach((id) => restrictedMessages.add(id));
  }
  const withheldConversations = await restrictedConversations(
    prisma,
    tenantId,
    sources.flatMap((source) =>
      source && !source.messageId ? (source.conversationId ?? []) : [],
    ),
    now,
  );
  return rows.map((row, index) => {
    const source = sources[index];
    if (!source) return row;
    const withheld = source.messageId
      ? restrictedMessages.has(source.messageId)
      : // With no conversation either, nothing can be decided.
        !source.conversationId ||
        withheldConversations.has(source.conversationId);
    return withheld ? { ...row, body: '' } : row;
  });
}
