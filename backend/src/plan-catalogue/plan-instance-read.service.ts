import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { PlanInstancePageDto } from './dto/plan-catalogue.dto';
import { PLAN_INSTANCE_SELECT } from './plan-instance.select';

/** Feature 93 PLC-5: one tenant's plan instances, keyset-paginated by id. */
@Injectable()
export class PlanInstanceReadService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    tenantId: string,
    limit = 25,
    after?: string,
  ): Promise<PlanInstancePageDto> {
    const rows = await this.prisma.plan_instances.findMany({
      where: { tenant_id: tenantId, ...(after ? { id: { gt: after } } : {}) },
      orderBy: { id: 'asc' },
      take: limit + 1,
      select: PLAN_INSTANCE_SELECT,
    });
    const items = rows.slice(0, limit);
    return {
      pagination: 'LIVE_KEYSET',
      items,
      next_after: rows.length > limit ? items[items.length - 1].id : null,
    };
  }
}
