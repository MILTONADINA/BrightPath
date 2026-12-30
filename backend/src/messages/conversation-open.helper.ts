import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  assertCanOpenConversation,
  type ConversationGroupCreationService,
} from './conversation-group-creation.service';
import type { ConversationSendPolicyService } from './conversation-send-policy.service';
import {
  createConversationWithArbitration,
  type ConversationWriteResult,
} from './conversation-write-concurrency.helper';
import {
  ConversationType,
  type CreateConversationDto,
} from './dto/conversation-crud.dto';
import { filterParticipantsToTenant } from './participant-tenant-filter';

/** POST /conversations: the exact requested audience, then its own gate. */
export async function openConversation(
  services: {
    prisma: PrismaService;
    sendPolicy: ConversationSendPolicyService;
    groups: Pick<ConversationGroupCreationService, 'assertCanCreate'>;
  },
  request: { dto: CreateConversationDto; userId: string; tenantId: string },
): Promise<ConversationWriteResult> {
  const { prisma, sendPolicy, groups } = services;
  const { dto, userId, tenantId } = request;
  // Resolve the exact requested audience inside the caller tenant.
  const requestedOthers = [
    ...new Set(dto.participant_ids.filter((id) => id !== userId)),
  ];
  const others = await filterParticipantsToTenant(
    prisma,
    requestedOthers,
    tenantId,
  );
  const type = dto.type ?? ConversationType.DIRECT;
  if (
    others.length !== requestedOthers.length ||
    (type === ConversationType.DIRECT && others.length !== 1)
  ) {
    // Do not reveal which identifier disappeared or belongs elsewhere. The
    // queued intent remains recoverable instead of being acknowledged as a
    // materially narrowed self-only conversation.
    throw new ConflictException(
      'Conversation participants are no longer available',
    );
  }
  await assertCanOpenConversation(
    { type, memberIds: others, callerId: userId, tenantId },
    sendPolicy,
    groups,
  );
  const memberIds = [...new Set([userId, ...others])];
  return createConversationWithArbitration(
    prisma,
    dto,
    userId,
    tenantId,
    memberIds,
  );
}
