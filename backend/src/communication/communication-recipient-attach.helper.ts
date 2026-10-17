import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { CommunicationActorContext } from './communication-actor-scope.helper';
import {
  authorizedCommunicationRecipientKeys,
  isAuthorizedCommunicationRecipient,
} from './communication-recipient-authorization.helper';
import type { RecipientItemDto } from './dto/communications.dto';

/**
 * Attach recipients while holding the owning draft row locked. Send/delete both
 * update that row, so they cannot cross this authorization-to-insert boundary.
 */
export async function attachCommunicationRecipientsAtomically(
  prisma: PrismaService,
  tenantId: string,
  communicationId: string,
  recipients: RecipientItemDto[],
  actor: CommunicationActorContext,
): Promise<{ added: number }> {
  return prisma.$transaction(async (tx) => {
    const actorSql = actor.organizationScope.tenantWide
      ? Prisma.empty
      : Prisma.sql`AND communication.sender_id = ${actor.userId}::uuid`;
    const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT communication.id
        FROM public.communications AS communication
       WHERE communication.id = ${communicationId}::uuid
         AND communication.tenant_id = ${tenantId}::uuid
         AND communication.status = 'draft'
         ${actorSql}
       FOR UPDATE OF communication
    `);
    if (!locked[0]) {
      throw new NotFoundException(`Communication ${communicationId} not found`);
    }
    if (recipients.length === 0) return { added: 0 };

    const authorized = await authorizedCommunicationRecipientKeys(
      tx,
      tenantId,
      recipients,
      actor.organizationScope,
    );
    if (
      recipients.some(
        (recipient) =>
          !isAuthorizedCommunicationRecipient(authorized, recipient),
      )
    ) {
      throw new NotFoundException(
        'One or more communication recipients are unavailable',
      );
    }

    const result = await tx.communication_recipients.createMany({
      data: recipients.map((recipient) => ({
        tenant_id: tenantId,
        communication_id: communicationId,
        recipient_id: recipient.recipient_id,
        recipient_type: recipient.recipient_type,
        delivery_status: 'pending',
      })),
    });
    return { added: result.count };
  });
}
