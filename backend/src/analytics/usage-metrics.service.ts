import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveTenantTimezone,
  tenantDayStartUtc,
} from '../common/tenant-timezone.util';

/**
 * Tenant-scoped plan-usage metrics for the Settings > Plan "Usage & Limits"
 * card. Every figure here is derived from a REAL source so the quota bars and
 * over-limit warnings are honest; metrics with no faithful source are reported
 * as `null` ("not tracked") rather than a fabricated 0.
 */
@Injectable()
export class UsageMetricsService {
  constructor(private prisma: PrismaService) {}

  async calculateRealTimeUsage(tenantId: string) {
    // Monthly quotas (SMS/WhatsApp) reset per billing cycle — count usage from
    // the start of the current calendar month. TENANT-LOCAL month boundary (a
    // server-UTC month start would exclude the first hours of the tenant-local
    // month for east-of-UTC tenants, undercounting the quota bar); sent_at is a
    // UTC instant, so resolve the UTC moment of the tenant-local 1st-of-month,
    // mirroring maintenance-requests.service.ts. Storage is a cumulative total.
    const tz = await resolveTenantTimezone(this.prisma, tenantId);
    const localMonth = new Intl.DateTimeFormat('en-CA', { timeZone: tz })
      .format(new Date())
      .slice(0, 7); // YYYY-MM
    const periodStart = tenantDayStartUtc(
      tz,
      new Date(`${localMonth}-01T12:00:00Z`),
    );
    const [year, month] = localMonth.split('-').map(Number);
    const nextMonthStart = tenantDayStartUtc(
      tz,
      new Date(Date.UTC(year, month, 1, 12)),
    );
    const periodEnd = new Date(nextMonthStart.getTime() - 1);

    const [seats, staffCount, messageUsage, storageAgg] = await Promise.all([
      this.prisma.students.count({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          current_status: 'active',
        },
      }),
      this.prisma.profiles.count({
        where: { tenant_id: tenantId, status: 'active' },
      }),
      // The entitlement meter is canonical. SMS log writes are best-effort,
      // and WhatsApp never writes broadcast_logs, so logs cannot be used as
      // quota counters. A read error deliberately rejects the endpoint.
      this.prisma.$queryRaw<
        Array<{ counter_key: string; count_value: bigint | number }>
      >`
          SELECT counter_key, count_value
          FROM usage_counters
          WHERE tenant_id = ${tenantId}::uuid
            AND counter_key IN ('sms_sent', 'whatsapp_messages')
            AND period_start <= NOW()
            AND (period_end IS NULL OR period_end >= NOW())
        `,
      // storage_gb: cumulative SUM of non-deleted uploaded file sizes.
      this.prisma.file_records.aggregate({
        where: { tenant_id: tenantId, deleted_at: null },
        _sum: { size_bytes: true },
      }),
    ]);

    const storageBytes = Number(storageAgg._sum.size_bytes ?? 0);
    const counters = new Map(
      messageUsage.map((row) => [row.counter_key, Number(row.count_value)]),
    );
    return {
      seats_used: seats,
      staff_count: staffCount,
      sms_sent: counters.get('sms_sent') ?? 0,
      whatsapp_sent: counters.get('whatsapp_messages') ?? 0,
      storage_gb: storageBytes / 1024 ** 3,
      periodStart: periodStart.toISOString(),
      periodEnd: periodEnd.toISOString(),
      // api_calls: no faithful tenant-scoped source. audit_logs records only
      // auditable mutations/security events, not raw API calls, so emitting a
      // count here would misrepresent usage. Reported as null ("not tracked").
      api_calls: null as number | null,
    };
  }
}
