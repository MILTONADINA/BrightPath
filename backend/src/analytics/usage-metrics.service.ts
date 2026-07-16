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

    const [seats, staffCount, smsAgg, whatsappAgg, storageAgg] =
      await Promise.all([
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
        // sms_sent / whatsapp_sent: real per-channel tally from broadcast_logs
        // (broadcast_type discriminates channel; sent_count is the delivered
        // tally) over the current billing period.
        this.prisma.broadcast_logs.aggregate({
          where: {
            tenant_id: tenantId,
            broadcast_type: 'sms',
            sent_at: { gte: periodStart },
          },
          _sum: { sent_count: true },
        }),
        this.prisma.broadcast_logs.aggregate({
          where: {
            tenant_id: tenantId,
            broadcast_type: 'whatsapp',
            sent_at: { gte: periodStart },
          },
          _sum: { sent_count: true },
        }),
        // storage_used_mb: cumulative SUM of non-deleted uploaded file sizes.
        this.prisma.file_records.aggregate({
          where: { tenant_id: tenantId, deleted_at: null },
          _sum: { size_bytes: true },
        }),
      ]);

    const storageBytes = Number(storageAgg._sum.size_bytes ?? 0);
    return {
      seats_used: seats,
      staff_count: staffCount,
      sms_sent: smsAgg._sum.sent_count ?? 0,
      whatsapp_sent: whatsappAgg._sum.sent_count ?? 0,
      storage_used_mb: Math.round(storageBytes / (1024 * 1024)),
      // api_calls: no faithful tenant-scoped source. audit_logs records only
      // auditable mutations/security events, not raw API calls, so emitting a
      // count here would misrepresent usage. Reported as null ("not tracked").
      api_calls: null as number | null,
    };
  }
}
