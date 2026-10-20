import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CommMessageStatsResponseDto } from './dto/comm-message-stats.dto';

/**
 * MessagesStatsService — mailbox counters for the portal messaging dashboard.
 *
 * Split out of MessagesService to stay under the 200-line service cap.
 */
@Injectable()
export class MessagesStatsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Counts for ONE user inside ONE tenant.
   *
   * Prisma connects as service_role and bypasses RLS, so the explicit tenant
   * predicate below is the only isolation on this path — without it a caller
   * would be counted across every tenant they ever appeared in.
   */
  async getStats(
    userId: string,
    tenantId: string,
  ): Promise<CommMessageStatsResponseDto> {
    // Fail closed. Handlers once forwarded a missing tenant as an empty
    // string, and an empty string reaching a @db.Uuid column is a Postgres
    // cast error → 500.
    // A principal with no tenant claim has no mailbox to summarise.
    if (!tenantId || !userId) {
      throw new ForbiddenException('No tenant context for message stats');
    }

    // message_recipients.tenant_id is NULLABLE (schema.prisma:3185) while
    // messages.tenant_id is NOT NULL (schema.prisma:3198), and legacy rows do
    // exist with a NULL tenant_id. Filtering the nullable local column would
    // silently drop those rows from the caller's own counts, so scope the
    // recipient side through the relation instead — that predicate is still an
    // explicit tenant_id in the WHERE (it joins messages.tenant_id), just the
    // authoritative copy of it.
    const receivedWhere = {
      recipient_id: userId,
      // Soft-deleted (delete-for-me / delete-for-all) rows are out of the
      // mailbox, matching messages.service.ts findAll.
      deleted_at: null,
      messages: { tenant_id: tenantId },
      users: { tenant_id: tenantId },
    };

    const [sent, received, unread] = await Promise.all([
      this.prisma.messages.count({
        where: { tenant_id: tenantId, sender_id: userId },
      }),
      this.prisma.message_recipients.count({ where: receivedWhere }),
      this.prisma.message_recipients.count({
        where: { ...receivedWhere, read_at: null },
      }),
    ]);

    return { sent, received, unread, total: sent + received };
  }
}
