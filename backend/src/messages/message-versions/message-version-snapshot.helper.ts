import { createHash } from 'crypto';
import { Prisma, type message_versions } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { isSerializationConflict } from '../../transport/transport-assignment-idempotency.helper';

export type MessageVersionRow = message_versions;
type Tx = Prisma.TransactionClient;

export function messageContentDigest(
  kind: string,
  content: string | null,
): string {
  return `sha256:${createHash('sha256')
    .update(JSON.stringify([kind, content]))
    .digest('hex')}`;
}

/**
 * Load the message in the caller tenant WITHOUT the is_deleted filter, so a
 * repeated retraction resolves idempotently. Missing = 404 (no oracle).
 */
export async function loadVersionedMessage(
  tx: Tx,
  messageId: string,
  tenantId: string,
) {
  const message = await tx.conversation_messages.findFirst({
    where: { id: messageId, tenant_id: tenantId },
  });
  if (!message) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Message not found',
      {
        messageId,
      },
    );
  }
  return message;
}

/** Only the sender may change their message; never another participant's. */
export function assertMessageSender(senderId: string, actorId: string): void {
  if (senderId !== actorId) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'You can only change your own messages',
    );
  }
}

/**
 * The exact school of the message, derived from the sender's own profile in
 * this tenant. Conversations carry no school column yet, so an unresolved
 * school fails closed rather than writing a NULL wildcard scope.
 */
export async function resolveMessageOrganization(
  tx: Pick<Tx, 'profiles'>,
  tenantId: string,
  senderId: string,
): Promise<string> {
  const profile = await tx.profiles.findFirst({
    where: { id: senderId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  if (!profile?.organization_id) {
    throw new DomainException(
      ErrorCode.MESSAGE_EDIT_POLICY_DENIED,
      'The message school scope cannot be derived.',
    );
  }
  return profile.organization_id;
}

/** Current audience = participants who have not left (exact tenant). */
export async function currentConversationAudience(
  tx: Tx,
  conversationId: string,
  tenantId: string,
): Promise<string[]> {
  const rows = await tx.conversation_participants.findMany({
    // prisma-scan-allow-unbounded: one conversation's membership; the edit
    // audience must be complete, a page could silently drop a recipient.
    where: {
      conversation_id: conversationId,
      tenant_id: tenantId,
      left_at: null,
    },
    select: { user_id: true },
  });
  return rows.map((row) => row.user_id).sort();
}

/** Intersection only: an edit can narrow the audience, never broaden it. */
export function narrowedAudience(
  original: readonly string[],
  current: readonly string[],
): string[] {
  const now = new Set(current);
  return [...new Set(original)].filter((id) => now.has(id)).sort();
}

export async function latestMessageVersion(
  tx: Tx,
  tenantId: string,
  organizationId: string,
  messageId: string,
): Promise<MessageVersionRow | null> {
  return tx.message_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      message_id: messageId,
    },
    orderBy: { version_no: 'desc' },
  });
}

/**
 * The unedited message is version 1. On the first edit or retraction, copy
 * the original content, accepted attachment identities and the audience at
 * that moment into an ORIGINAL row so prior lawful evidence survives.
 */
export async function ensureOriginalMessageVersion(
  tx: Tx,
  message: {
    id: string;
    tenant_id: string;
    conversation_id: string;
    sender_id: string;
    content: string;
    attachments: Prisma.JsonValue | null;
  },
  organizationId: string,
): Promise<MessageVersionRow> {
  const latest = await latestMessageVersion(
    tx,
    message.tenant_id,
    organizationId,
    message.id,
  );
  if (latest) return latest;
  const audience = await currentConversationAudience(
    tx,
    message.conversation_id,
    message.tenant_id,
  );
  return tx.message_versions.create({
    data: {
      tenant_id: message.tenant_id,
      organization_id: organizationId,
      message_id: message.id,
      conversation_id: message.conversation_id,
      version_no: 1,
      kind: 'ORIGINAL',
      content: message.content,
      content_digest: messageContentDigest('ORIGINAL', message.content),
      attachments: message.attachments ?? [],
      audience_user_ids: audience,
      editor_id: message.sender_id,
      intent_id: null,
    },
  });
}

/**
 * A duplicate version key, or a serialization abort in any shape: a locking
 * read that waited for a concurrent writer reports it as a raw query failure.
 */
export function isVersionRace(error: unknown): boolean {
  return (
    isSerializationConflict(error) ||
    (error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002')
  );
}

export function staleBase(currentVersion?: number): DomainException {
  return new DomainException(
    ErrorCode.MESSAGE_VERSION_STALE_BASE,
    'The message changed since this version was read.',
    currentVersion === undefined
      ? undefined
      : { current_version: currentVersion },
  );
}
