import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  communicationBroadcastActorWhere,
  requireCommunicationActorAccess,
  type CommunicationActorContext,
} from './communication-actor-scope.helper';

/**
 * Extended delivery reads/writes for the portal's communication dashboard:
 * broadcast lookup and per-recipient delivery listing. Every query is scoped
 * to the caller's JWT tenant and sender ownership (or an explicit tenant-wide
 * grant) is enforced at the owning communication.
 */
@Injectable()
export class CommunicationDeliveryExtendedService {
  constructor(private readonly prisma: PrismaService) {}

  async getBroadcast(
    tenantId: string,
    id: string,
    actor: CommunicationActorContext,
  ) {
    const row = await this.prisma.broadcast_logs.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...communicationBroadcastActorWhere(actor),
      },
    });
    if (!row) throw new NotFoundException(`Broadcast ${id} not found`);
    return row;
  }

  async listRecipients(
    tenantId: string,
    messageId: string,
    actor: CommunicationActorContext,
    channel?: string,
  ) {
    const communication = await requireCommunicationActorAccess(
      this.prisma,
      tenantId,
      messageId,
      actor,
      channel,
    );
    const rows = await this.prisma.communication_recipients.findMany({
      where: {
        tenant_id: tenantId,
        communication_id: messageId,
      },
      orderBy: { created_at: 'desc' },
      take: 1000,
    });
    return rows.map((r) => ({
      id: r.id,
      recipient_id: r.recipient_id ?? '',
      recipient_name: '',
      recipient_phone: undefined,
      status: r.delivery_status ?? 'pending',
      sent_at: r.created_at?.toISOString() ?? null,
      delivered_at: r.delivered_at?.toISOString() ?? null,
      read_at: r.read_at?.toISOString() ?? null,
      error_message: null,
      metadata: { channel: communication.type },
    }));
  }
}
