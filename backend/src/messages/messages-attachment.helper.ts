import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FilesStorageService } from '../files/files-storage.service';
import { resolvePromotedReadTarget } from '../files/file-promoted-read.service';
import type { Prisma } from '@prisma/client';
import {
  AcceptedAttachmentLink,
  assertAcceptedAttachments,
  linkAcceptedAttachments,
} from '../record-boundaries/messages/message-attachment-accept.helper';

/** The entity a conversation-message attachment is linked to. */
export const CONVERSATION_MESSAGE_ATTACHMENT_ENTITY = 'conversation_message';

export interface MessageAttachmentRef {
  /** Refused: a URL is never attachment identity (feature-09 FR-025). */
  attachmentUrl?: string;
  /** The id of a USABLE file-lifecycle object (feature 15, BP-FILE-ATTACH-001). */
  attachmentFileId?: string;
}

export interface DurableMessageAttachments {
  /** The JSON stored on the message: the client key and the file id only. */
  stored: Record<string, unknown>;
  /** Linked inside the message transaction by linkAcceptedAttachments. */
  link: AcceptedAttachmentLink | null;
}

/**
 * features/feature-09 FR-025 with BP-FILE-ATTACH-001: an attachment is the id of
 * a conclusively USABLE chat attachment the sender uploaded through the file
 * lifecycle of feature 15, in the sender's tenant AND leaf school. A public,
 * provider or signed storage URL is refused before any lookup; no URL, bucket
 * or path is ever stored on the message.
 */
export async function durableMessageAttachments(
  prisma: PrismaService,
  ref: MessageAttachmentRef,
  clientMessageId: string | undefined,
  tenantId: string,
  senderId: string,
): Promise<DurableMessageAttachments> {
  const stored: Record<string, unknown> = { clientMessageId };
  if (ref.attachmentUrl) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'Attachments are referenced by a file-lifecycle file id, never a URL',
      { field: 'attachmentUrl' },
    );
  }
  if (!ref.attachmentFileId) return { stored, link: null };

  const profile = await prisma.profiles.findFirst({
    where: { id: senderId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  const organizationId = profile?.organization_id ?? '';
  const fileIds = await assertAcceptedAttachments(
    prisma,
    tenantId,
    senderId,
    [ref.attachmentFileId],
    organizationId,
  );
  stored.fileId = fileIds[0];
  return { stored, link: { tenantId, organizationId, senderId, fileIds } };
}

/** Links the accepted object to this message inside its transaction. */
export function linkMessageAttachment(
  tx: Pick<Prisma.TransactionClient, 'file_records'>,
  link: AcceptedAttachmentLink | null,
  messageId: string,
): Promise<void> {
  return linkAcceptedAttachments(
    tx,
    link,
    CONVERSATION_MESSAGE_ATTACHMENT_ENTITY,
    messageId,
  );
}

/**
 * Mint a fresh read capability only after the caller's conversation access was
 * verified, and only for the promoted immutable version of a USABLE object
 * linked to THIS message (feature 15 FR-007). A legacy stored URL, an unlinked
 * or foreign object and a staging path get no capability at all.
 */
export async function freshMessageAttachmentUrl(
  prisma: PrismaService,
  storage: FilesStorageService,
  attachments: Record<string, unknown> | null,
  tenantId: string,
  messageId: string,
): Promise<string | null> {
  const fileId = attachments?.fileId;
  if (typeof fileId !== 'string') return null;
  const file = await prisma.file_records.findFirst({
    where: {
      id: fileId,
      tenant_id: tenantId,
      category: 'chat_attachment',
      deleted_at: null,
      attached_entity_type: CONVERSATION_MESSAGE_ATTACHMENT_ENTITY,
      attached_entity_id: messageId,
    },
    select: {
      file_name: true,
      category: true,
      lifecycle_state: true,
      promoted_object_ref: true,
      promoted_digest: true,
      verified_digest: true,
    },
  });
  const target = file ? resolvePromotedReadTarget(file) : undefined;
  if (!file || !target) return null;
  return (
    (await storage.getSignedDownloadUrl(
      target.path,
      file.file_name,
      file.category,
      target.bucket,
    )) ?? null
  );
}
