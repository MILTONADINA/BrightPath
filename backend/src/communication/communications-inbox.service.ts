import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { fetchSenderProfiles, toInboxMessage } from './communications.helpers';

/**
 * Read-side of the compose flow: a parent's unread messages and the
 * school-wide announcements a student sees. Tenant-scoped on top of RLS.
 */
@Injectable()
export class CommunicationsInboxService {
  constructor(private readonly prisma: PrismaService) {}

  async unreadForParent(tenantId: string, parentProfileId: string) {
    const recs = await this.prisma.communication_recipients.findMany({
      // INV-TRUTH-004: the 100-row cap belongs to the final sent-message query.
      // Capping recipient links first let duplicate/draft ids hide later sent
      // unread messages, so this intermediate id set must be complete.
      where: {
        tenant_id: tenantId,
        recipient_id: parentProfileId,
        read_at: null,
      },
      select: { communication_id: true },
      distinct: ['communication_id'],
      // prisma-scan-allow-unbounded: one parent's complete unread id set is
      // required before the final status predicate and 100-message cap.
    });
    const commIds = [...new Set(recs.map((r) => r.communication_id))];
    if (commIds.length === 0) return [];
    const rows = await this.prisma.communications.findMany({
      where: { tenant_id: tenantId, id: { in: commIds }, status: 'sent' },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
    return this.withSenders(tenantId, rows);
  }

  /** School-wide announcements are broadcast, so every student sees them. */
  async studentAnnouncements(tenantId: string) {
    const rows = await this.prisma.communications.findMany({
      where: {
        tenant_id: tenantId,
        type: { in: ['announcement', 'broadcast'] },
        status: 'sent',
      },
      orderBy: { created_at: 'desc' },
      take: 50,
    });
    return this.withSenders(tenantId, rows);
  }

  private async withSenders(
    tenantId: string,
    rows: Array<Parameters<typeof toInboxMessage>[0]>,
  ) {
    const senders = await fetchSenderProfiles(
      this.prisma,
      tenantId,
      rows.map((r) => r.sender_id).filter((v): v is string => !!v),
    );
    return rows.map((r) =>
      toInboxMessage(
        r,
        r.sender_id ? (senders.get(r.sender_id) ?? null) : null,
      ),
    );
  }
}
