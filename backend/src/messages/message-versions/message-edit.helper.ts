import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertMessageSender,
  currentConversationAudience,
  ensureOriginalMessageVersion,
  isVersionRace,
  loadVersionedMessage,
  messageContentDigest,
  narrowedAudience,
  resolveMessageOrganization,
  staleBase,
  type MessageVersionRow,
} from './message-version-snapshot.helper';
import { sanitizeMessageForHistory } from '../conversation-message-sanitizer.helper';
import { mayAccessGroupMessage } from '../conversation-group-window.helper';

export interface MessageEditInput {
  messageId: string;
  tenantId: string;
  actorId: string;
  body: string;
  baseVersion: number | undefined;
  intentId: string | undefined;
}

export interface MessageEditResult {
  version: MessageVersionRow;
  message: Prisma.conversation_messagesGetPayload<{ include: { users: true } }>;
  replayed: boolean;
}

function policyDenied(message: string): DomainException {
  return new DomainException(ErrorCode.MESSAGE_EDIT_POLICY_DENIED, message);
}

/**
 * BP-MESSAGE-EDIT-001: append version n+1 on an exact base under the current
 * audience and editing policy. Prior content and accepted attachment
 * identities stay in earlier rows; the audience is the intersection of the
 * original and the current audience, so it can never broaden.
 */
export async function appendMessageEdit(
  prisma: PrismaService,
  input: MessageEditInput,
): Promise<MessageEditResult> {
  // A client that cannot state its base cannot be protected from a stale overwrite.
  if (input.baseVersion === undefined) throw staleBase();
  const baseVersion = input.baseVersion;
  try {
    return await prisma.$transaction(
      async (tx) => {
        // The row lock a retraction and a hold publication take first, so an
        // edit and a retraction of one message cannot deadlock (GR-12).
        await tx.$queryRaw`
          SELECT id FROM public.conversation_messages
           WHERE id = ${input.messageId}::uuid
             AND tenant_id = ${input.tenantId}::uuid
           FOR UPDATE`;
        const message = await loadVersionedMessage(
          tx,
          input.messageId,
          input.tenantId,
        );
        if (message.is_deleted) {
          throw new DomainException(
            ErrorCode.RESOURCE_NOT_FOUND,
            'Message not found',
          );
        }
        assertMessageSender(message.sender_id, input.actorId);
        const audienceNow = await currentConversationAudience(
          tx,
          message.conversation_id,
          input.tenantId,
        );
        if (
          !audienceNow.includes(input.actorId) ||
          !(await mayAccessGroupMessage(
            tx,
            input.tenantId,
            input.actorId,
            message.id,
          ))
        ) {
          throw policyDenied(
            'You are no longer a participant of this conversation.',
          );
        }
        const conversation = await tx.conversations.findFirst({
          where: { id: message.conversation_id, tenant_id: input.tenantId },
          select: { is_archived: true },
        });
        if (!conversation || conversation.is_archived) {
          throw policyDenied('The conversation no longer accepts edits.');
        }
        const organizationId = await resolveMessageOrganization(
          tx,
          input.tenantId,
          message.sender_id,
        );
        const digest = messageContentDigest('EDIT', input.body);
        if (input.intentId) {
          const prior = await tx.message_versions.findFirst({
            where: {
              tenant_id: input.tenantId,
              organization_id: organizationId,
              message_id: message.id,
              intent_id: input.intentId,
            },
          });
          if (prior) {
            if (prior.kind !== 'EDIT' || prior.content_digest !== digest) {
              throw new DomainException(
                ErrorCode.MESSAGE_INTENT_CONFLICT,
                'This intent was already used for a different change.',
              );
            }
            const current = await tx.conversation_messages.findFirstOrThrow({
              where: { id: message.id, tenant_id: input.tenantId },
              include: { users: true },
            });
            return { version: prior, message: current, replayed: true };
          }
        }
        const latest = await ensureOriginalMessageVersion(
          tx,
          message,
          organizationId,
        );
        if (latest.kind === 'RETRACTION')
          throw policyDenied('The message was retracted.');
        if (latest.version_no !== baseVersion)
          throw staleBase(latest.version_no);
        // FR-025 (features/feature-09): an edit is rich content too; it passes the
        // same allowlisted versioned sanitizer as a send before it is stored.
        const content = sanitizeMessageForHistory(input.body);

        const version = await tx.message_versions.create({
          data: {
            tenant_id: input.tenantId,
            organization_id: organizationId,
            message_id: message.id,
            conversation_id: message.conversation_id,
            version_no: latest.version_no + 1,
            kind: 'EDIT',
            content,
            content_digest: digest,
            // Accepted attachment identities are carried, never replaced.
            attachments: latest.attachments ?? [],
            audience_user_ids: narrowedAudience(
              latest.audience_user_ids,
              audienceNow,
            ),
            editor_id: input.actorId,
            intent_id: input.intentId ?? null,
          },
        });
        const updated = await tx.conversation_messages.update({
          where: { id: message.id, tenant_id: input.tenantId },
          data: { content, is_edited: true, updated_at: new Date() },
          include: { users: true },
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: input.tenantId,
            school_id: organizationId,
            user_id: input.actorId,
            action: 'message.edit',
            resource_type: 'conversation_message',
            resource_id: message.id,
            status: 'success',
            changes: { version: version.version_no, version_id: version.id },
          },
        });
        return { version, message: updated, replayed: false };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (isVersionRace(error)) throw staleBase();
    throw error;
  }
}
