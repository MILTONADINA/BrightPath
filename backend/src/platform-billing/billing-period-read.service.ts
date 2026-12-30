import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { periodView } from './billing-period-view.helper';
import type { PlatformBillingPeriodPageDto } from './dto/billing-period-read.dto';

/**
 * BPR-1 to BPR-5: reads stored billing periods. It writes nothing and prices
 * nothing. The caller is a platform operator, so the tenant and school come from
 * the path and every query predicates both.
 */
@Injectable()
export class BillingPeriodReadService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    tenantId: string,
    schoolId: string,
    limit = 25,
    after?: string,
  ): Promise<PlatformBillingPeriodPageDto> {
    // Deactivated or archived schools keep their history (BPR-2).
    const school = await this.prisma.organizations.findFirst({
      where: { id: schoolId, tenant_id: tenantId, type: 'school' },
      select: { id: true },
    });
    if (!school) throw new NotFoundException('School not found');
    const rows = await this.prisma.platform_billing_periods.findMany({
      where: {
        tenant_id: tenantId,
        school_id: schoolId,
        ...(after ? { starts_at: { gt: new Date(after) } } : {}),
      },
      select: { id: true, starts_at: true, ends_at: true, snapshot: true },
      orderBy: { starts_at: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    // One `paid` event at most for each period (unique period and kind).
    const events = page.length
      ? await this.prisma.platform_billing_period_events.findMany({
          where: {
            tenant_id: tenantId,
            school_id: schoolId,
            kind: 'paid',
            period_id: { in: page.map((row) => row.id) },
          },
          select: { period_id: true, recorded_at: true },
          take: page.length,
        })
      : [];
    const paid = new Map(events.map((e) => [e.period_id, e.recorded_at]));
    return {
      pagination: 'LIVE_KEYSET',
      items: page.map((row) => periodView(row, paid.get(row.id))),
      next_after:
        rows.length > limit
          ? page[page.length - 1].starts_at.toISOString()
          : null,
    };
  }
}
