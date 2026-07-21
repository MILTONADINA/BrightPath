import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Extended delivery reads/writes for the portal's communication dashboard:
 * broadcast lookup, per-recipient delivery listing, single-recipient retry, and
 * bulk notification-status updates. Every query is scoped to the caller's JWT
 * tenant on top of RLS; ids in the body are validated against that tenant.
 */
@Injectable()
export class CommunicationDeliveryExtendedService {
  constructor(private readonly prisma: PrismaService) {}

  async getBroadcast(tenantId: string, id: string) {
    const row = await this.prisma.broadcast_logs.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!row) throw new NotFoundException(`Broadcast ${id} not found`);
    return row;
  }

  async listRecipients(tenantId: string, messageId: string, channel?: string) {
    const rows = await this.prisma.communication_recipients.findMany({
      where: {
        tenant_id: tenantId,
        communication_id: messageId,
        ...(channel ? { recipient_type: channel } : {}),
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
      metadata: { channel: r.recipient_type ?? null },
    }));
  }

  async retry(
    tenantId: string,
    recipientId: string,
  ): Promise<{ success: boolean }> {
    const found = await this.prisma.communication_recipients.findFirst({
      where: { id: recipientId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!found) {
      throw new NotFoundException(`Delivery record ${recipientId} not found`);
    }
    await this.prisma.communication_recipients.update({
      where: { id: recipientId },
      data: { delivery_status: 'pending', updated_at: new Date() },
    });
    return { success: true };
  }

  async updateStatuses(
    tenantId: string,
    ids: string[],
    statusData: Record<string, unknown>,
  ): Promise<{ success: boolean; updated: number }> {
    if (ids.length === 0) return { success: true, updated: 0 };
    const status =
      typeof statusData.status === 'string' ? statusData.status : undefined;
    // R74: MERGE statusData into the existing metadata (the DTO documents "merge"),
    // not a full-column overwrite. metadata is render-load-bearing — notifications-
    // system reads notification_type/priority/expires_at back OUT of it — so an
    // overwrite wiped every targeted notification's type/priority. jsonb `||` merges
    // the new keys over the old atomically in one statement.
    const setStatus = status ? Prisma.sql`, status = ${status}` : Prisma.empty;
    const updated = await this.prisma.$executeRaw(Prisma.sql`
      UPDATE notifications
      SET metadata = COALESCE(metadata, '{}'::jsonb) || ${JSON.stringify(statusData)}::jsonb,
          updated_at = now()${setStatus}
      WHERE id IN (${Prisma.join(ids)})
        AND tenant_id = ${tenantId}::uuid
        AND deleted_at IS NULL
    `);
    return { success: true, updated };
  }
}
