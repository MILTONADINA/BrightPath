import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  SmsMessagesQueryDto,
  type SmsStatus,
} from './dto/sms-messages-query.dto';

/**
 * Read shape the portal (`apps/portal/src/lib/api/sms.ts` → `SMSMessage`)
 * consumes. SMS dispatches are recorded in `broadcast_logs`
 * (`broadcast_type = 'sms'`); fields with no backing column are derived or
 * omitted honestly (see notes on each field).
 */
export interface SmsMessageView {
  id: string;
  tenant_id: string;
  // No per-recipient category column on broadcast_logs → always 'custom'.
  recipient_type: 'student' | 'guardian' | 'staff' | 'custom';
  // No stored phone/recipient columns → omitted (both optional client-side).
  phone_number: string;
  message: string;
  status: SmsStatus;
  sent_at?: string;
  template_id?: string;
  sent_by: string;
  created_at: string;
  updated_at: string;
}

export interface SmsStatsView {
  total: number;
  sent: number;
  delivered: number;
  failed: number;
  pending: number;
}

@Injectable()
export class SmsMessagesService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private static status(row: {
    sent_count: number | null;
    delivered_count: number | null;
    failed_count: number | null;
  }): SmsStatus {
    if ((row.delivered_count ?? 0) > 0) return 'delivered';
    if ((row.sent_count ?? 0) > 0) return 'sent';
    if ((row.failed_count ?? 0) > 0) return 'failed';
    return 'pending';
  }

  /** Logged SMS broadcasts for the caller's tenant, newest first. */
  async messages(
    userId: string,
    query: SmsMessagesQueryDto,
  ): Promise<SmsMessageView[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const rows = await this.prisma.broadcast_logs.findMany({
      where: { tenant_id: tenantId, broadcast_type: 'sms' },
      orderBy: { created_at: 'desc' },
      take: Math.min(query.limit ?? 100, 1000),
      select: {
        id: true,
        tenant_id: true,
        content: true,
        template_id: true,
        initiated_by: true,
        sent_count: true,
        delivered_count: true,
        failed_count: true,
        sent_at: true,
        created_at: true,
        updated_at: true,
      },
    });
    const mapped = rows.map<SmsMessageView>((r) => ({
      id: r.id,
      tenant_id: r.tenant_id,
      recipient_type: 'custom',
      phone_number: '',
      message: r.content ?? '',
      status: SmsMessagesService.status(r),
      sent_at: r.sent_at?.toISOString(),
      template_id: r.template_id ?? undefined,
      sent_by: r.initiated_by ?? '',
      created_at: (r.created_at ?? new Date(0)).toISOString(),
      updated_at: (r.updated_at ?? new Date(0)).toISOString(),
    }));
    // recipientType has no backing column, so it is not filterable server-side.
    return query.status
      ? mapped.filter((m) => m.status === query.status)
      : mapped;
  }

  /** Aggregate SMS delivery counters for the caller's tenant. */
  async stats(userId: string): Promise<SmsStatsView> {
    const empty: SmsStatsView = {
      total: 0,
      sent: 0,
      delivered: 0,
      failed: 0,
      pending: 0,
    };
    const tenantId = await this.tenant(userId);
    if (!tenantId) return empty;
    const agg = await this.prisma.broadcast_logs.aggregate({
      where: { tenant_id: tenantId, broadcast_type: 'sms' },
      _sum: {
        recipient_count: true,
        sent_count: true,
        delivered_count: true,
        failed_count: true,
      },
    });
    const total = agg._sum.recipient_count ?? 0;
    const sent = agg._sum.sent_count ?? 0;
    const delivered = agg._sum.delivered_count ?? 0;
    const failed = agg._sum.failed_count ?? 0;
    return {
      total,
      sent,
      delivered,
      failed,
      pending: Math.max(total - sent - failed, 0),
    };
  }
}
