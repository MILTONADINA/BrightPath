import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';

interface BroadcastInput {
  tenant_id: string;
  sender_id: string;
  message: string;
  recipient_type: string;
  filter_ids?: string[];
}

/**
 * Resolves a broadcast's audience to tenant-member user ids, dispatches an
 * in-app notification to each (tenant-validated by NotificationService), and
 * records a tenant-scoped broadcast_logs row. Replaces the former placeholder
 * stub with real, tenant-safe delivery. SMS/email fan-out is gated on provider
 * config and handled downstream; in-app delivery always runs.
 */
@Injectable()
export class CommunicationBroadcastDispatchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationService,
  ) {}

  async dispatch(data: BroadcastInput) {
    const tenantId = data.tenant_id;
    if (!tenantId) return { id: null, status: 'failed', recipientCount: 0 };

    const recipientIds = await this.resolveRecipients(
      tenantId,
      data.recipient_type,
      data.filter_ids ?? [],
    );
    if (recipientIds.length) {
      await this.notifications.createBulkNotifications(
        recipientIds.map((uid) => ({
          tenant_id: tenantId,
          user_id: uid,
          title: 'Announcement',
          message: data.message,
          type: 'info' as const,
        })),
        tenantId,
      );
    }

    const log = await this.prisma.broadcast_logs.create({
      data: {
        tenant_id: tenantId,
        broadcast_type: data.recipient_type || 'all',
        content: data.message,
        channels: ['push'],
        recipient_count: recipientIds.length,
        sent_count: recipientIds.length,
        initiated_by: data.sender_id || null,
        sent_at: new Date(),
      },
    });
    return { id: log.id, status: 'sent', recipientCount: recipientIds.length };
  }

  /** Resolve the audience to a de-duplicated set of tenant-scoped user ids. */
  private async resolveRecipients(
    tenantId: string,
    type: string,
    filterIds: string[],
  ): Promise<string[]> {
    if (type === 'all') {
      const rows = await this.prisma.profiles.findMany({
        where: { tenant_id: tenantId },
        select: { id: true },
        take: 5000,
      });
      return rows.map((r) => r.id);
    }
    if (type === 'role' && filterIds.length) {
      const rows = await this.prisma.user_roles.findMany({
        where: { tenant_id: tenantId, role: { in: filterIds } },
        select: { user_id: true },
        take: 5000,
      });
      return [...new Set(rows.map((r) => r.user_id))];
    }
    // individual / explicit ids — re-validated against the tenant downstream.
    return [...new Set(filterIds)];
  }
}
