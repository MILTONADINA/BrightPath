import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { loadSubscriptionById } from './saas-lifecycle-store.helper';
import { termView } from './saas-lifecycle-view.helper';

/** Feature 93 operator read: keyset-paged term history (<= 100 per page). */
@Injectable()
export class SaasTermQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async listTerms(subscriptionId: string, limit = 25, after = 0) {
    const sub = await this.prisma.$transaction((tx) =>
      loadSubscriptionById(tx, subscriptionId),
    );
    const take = Math.min(Math.max(limit, 1), 100);
    const rows = await this.prisma.subscription_terms.findMany({
      where: {
        tenant_id: sub.tenant_id,
        subscription_id: sub.id,
        term_no: { gt: after },
      },
      orderBy: { term_no: 'asc' },
      take: take + 1,
    });
    const page = rows.slice(0, take);
    return {
      data: page.map(termView),
      next_cursor: rows.length > take ? page[page.length - 1].term_no : null,
    };
  }
}
