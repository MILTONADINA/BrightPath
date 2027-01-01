import type { Prisma } from '@prisma/client';
import { Logger } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { sanitizeRichContent } from '../../common/rich-content-allowlist.helper';
import { findSensitivePreviewCategories } from '../communication-preview-minimisation.helper';
import {
  isConversationSendRestricted,
  isMessageRestricted,
} from '../moderation/comm-moderation-restriction-enforce.helper';
import type { CommDispatchDto } from '../dto/comm-dispatch.dto';

/** FR-023/FR-024: no target identity, failed recipient or policy detail is disclosed. */
export function refuseDispatch(): never {
  new Logger('CommDispatch').warn(
    'Denied communication.dispatch scope=TENANT_SCHOOL_RESOURCE',
  );
  throw new DomainException(
    ErrorCode.OPERATION_NOT_PERMITTED,
    'This operation is not permitted.',
  );
}

export type DispatchContextClient = Pick<
  Prisma.TransactionClient,
  | 'comm_dispatch_audiences'
  | 'conversation_messages'
  | 'conversation_participants'
  | 'communication_language_activations'
  | 'comm_moderation_restrictions'
  | 'comm_moderation_steps'
>;

/**
 * FR-023: audience_ref is a backend-held definition, not a recipient list. Its
 * drafter, conversation, school, purpose and locale are immutable stored facts.
 * A definition is written only by the feature-09 audience lifecycle, after a
 * second, school-named person publishes it; there is no prototype fallback.
 * The drafter is the author of the content and never the person who sends it.
 */
export async function resolveDispatchContext(
  tx: DispatchContextClient,
  tenantId: string,
  actorId: string,
  dto: Pick<CommDispatchDto, 'message_ref' | 'audience_ref'>,
) {
  const audience = await tx.comm_dispatch_audiences.findFirst({
    where: { id: dto.audience_ref, tenant_id: tenantId },
  });
  if (!audience || audience.sender_principal_id === actorId) refuseDispatch();
  const authorId = audience.sender_principal_id;
  const message = await tx.conversation_messages.findFirst({
    where: {
      id: dto.message_ref,
      tenant_id: tenantId,
      sender_id: authorId,
      conversation_id: audience.conversation_id,
      is_deleted: false,
    },
    select: {
      id: true,
      content: true,
      conversation_id: true,
      created_at: true,
    },
  });
  const participant = await tx.conversation_participants.findFirst({
    where: {
      tenant_id: tenantId,
      conversation_id: audience.conversation_id,
      user_id: authorId,
      left_at: null,
    },
    select: { id: true },
  });
  const language = await tx.communication_language_activations.findFirst({
    where: { tenant_id: tenantId, language_code: audience.locale },
    select: { id: true },
  });
  if (!message || !participant || !language) refuseDispatch();
  const body = sanitizeRichContent(message.content, 'sms');
  if (
    !body.trim() ||
    body.length > 1600 ||
    findSensitivePreviewCategories(body).length > 0
  )
    refuseDispatch();
  const now = new Date();
  if (
    (await isMessageRestricted(tx, tenantId, message.id, now)) ||
    (await isConversationSendRestricted(
      tx,
      tenantId,
      authorId,
      audience.conversation_id,
      now,
    )) ||
    (await isConversationSendRestricted(
      tx,
      tenantId,
      actorId,
      audience.conversation_id,
      now,
    ))
  )
    refuseDispatch();
  return { audience, body, sentAt: message.created_at };
}

export type DispatchContext = Awaited<
  ReturnType<typeof resolveDispatchContext>
>;
