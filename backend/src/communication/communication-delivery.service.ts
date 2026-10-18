import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  requireCommunicationActorAccess,
  type CommunicationActorContext,
} from './communication-actor-scope.helper';

type RecipientRow = Prisma.communication_recipientsGetPayload<
  Record<string, never>
>;

/**
 * Delivery tracking (backed by communication_recipients — the per-message
 * delivery/read state) plus broadcast counter updates (broadcast_logs). All
 * tenant-scoped on top of RLS.
 */
@Injectable()
export class CommunicationDeliveryService {
  constructor(private readonly prisma: PrismaService) {}

  private static toStatus(
    messageId: string,
    channel: string,
    row: RecipientRow | null,
  ) {
    return {
      id: row?.id ?? null,
      messageId,
      channel,
      status: row?.delivery_status ?? 'pending',
      deliveredAt: row?.delivered_at?.toISOString() ?? null,
      readAt: row?.read_at?.toISOString() ?? null,
      errorMessage: null,
    };
  }

  async getDeliveryStatus(
    tenantId: string,
    messageId: string,
    actor: CommunicationActorContext,
  ) {
    const communication = await requireCommunicationActorAccess(
      this.prisma,
      tenantId,
      messageId,
      actor,
    );
    const row = await this.prisma.communication_recipients.findFirst({
      where: { tenant_id: tenantId, communication_id: messageId },
      orderBy: { updated_at: 'desc' },
    });
    return CommunicationDeliveryService.toStatus(
      messageId,
      communication.type,
      row,
    );
  }
}
