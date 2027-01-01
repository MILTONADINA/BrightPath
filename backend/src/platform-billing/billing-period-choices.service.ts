import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { PlatformBillingChoicePageDto } from './dto/billing-period-choices.dto';

type Choice = { id: string; name: string };

const page = (rows: Choice[], limit: number): PlatformBillingChoicePageDto => ({
  pagination: 'LIVE_KEYSET',
  items: rows.slice(0, limit),
  next_cursor: rows.length > limit ? rows[limit - 1].id : null,
});

const window = (limit: number, cursor?: string) => ({
  select: { id: true, name: true },
  orderBy: [{ name: 'asc' as const }, { id: 'asc' as const }],
  take: limit + 1,
  ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
});

/**
 * BPR-6: the names the billing screen picks from. Deactivated tenants and
 * schools stay listed, because their stored periods stay readable (BPR-2).
 */
@Injectable()
export class BillingPeriodChoicesService {
  constructor(private readonly prisma: PrismaService) {}

  async tenants(limit = 25, cursor?: string) {
    return page(
      await this.prisma.tenants.findMany(window(limit, cursor)),
      limit,
    );
  }

  async schools(tenantId: string, limit = 25, cursor?: string) {
    return page(
      await this.prisma.organizations.findMany({
        where: { tenant_id: tenantId, type: 'school' },
        ...window(limit, cursor),
      }),
      limit,
    );
  }
}
