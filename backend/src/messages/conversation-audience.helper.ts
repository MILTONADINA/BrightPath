import { ForbiddenException } from '@nestjs/common';
import { USER_BLOCK_RECIPIENT_UNAVAILABLE } from '../communication/user-block-rules.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { filterParticipantsToTenant } from './participant-tenant-filter';

/**
 * features/feature-31 FR-027: the server-derived audience of a send. A refusal
 * carries the one code that names no party.
 */
const unavailable = () =>
  new ForbiddenException(USER_BLOCK_RECIPIENT_UNAVAILABLE);

/** Anything that is not an explicit group is a two-party conversation. */
export async function isDirectConversation(
  prisma: PrismaService,
  conversationId: string,
  tenantId: string,
): Promise<boolean> {
  const conversation = await prisma.conversations.findFirst({
    where: { id: conversationId, tenant_id: tenantId },
    select: { type: true },
  });
  return conversation?.type !== 'group';
}

/** A direct conversation has one counterpart: a third member stops the send. */
export async function assertNoThirdParty(
  prisma: PrismaService,
  conversationId: string,
  tenantId: string,
  recipientIds: readonly string[],
): Promise<void> {
  if (recipientIds.length < 2) return;
  if (await isDirectConversation(prisma, conversationId, tenantId)) {
    throw unavailable();
  }
}

/** A participant row does not make another tenant's account a recipient. */
export async function assertRecipientsInTenant(
  prisma: PrismaService,
  recipientIds: readonly string[],
  tenantId: string,
): Promise<void> {
  const known = await filterParticipantsToTenant(
    prisma,
    [...recipientIds],
    tenantId,
  );
  if (known.length !== recipientIds.length) throw unavailable();
}
