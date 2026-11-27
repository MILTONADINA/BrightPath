import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import {
  type AuthorityActor,
  INSTITUTION_AUTHORITY_OPERATIONS as OPS,
  authorizedLeafIds,
} from '../common/capabilities/institution-model-authority.capabilities';
import { InstitutionModelOptionalLeafPageQueryDto } from './dto/organization-authority.dto';

export const NETWORK_NOT_SHOWN_NOTE =
  'Not shown: leaves you are not authorized for';

type Line = {
  currency: string | null;
  status: string;
  invoice_count: number;
  total_amount: string;
  amount_paid: string;
};

const zero = new Prisma.Decimal(0);

/**
 * FR-009 network reporting. The authorized leaf set is resolved FIRST (exact
 * leaf grant for the report operation, non-group organizations of the tenant)
 * and every later read, the count included, is predicated on it. A group-root
 * administrator with no leaf grant therefore receives no operational row and
 * no hint of how many leaves were withheld.
 *
 * Money stays Decimal and is grouped per (leaf, currency, status). Nothing is
 * ever summed across currencies: a null currency is its own line, never
 * folded into a default.
 */
@Injectable()
export class OrganizationNetworkReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async report(
    actor: AuthorityActor,
    query: InstitutionModelOptionalLeafPageQueryDto,
  ) {
    const limit = query.limit ?? 25;
    let leafIds = await authorizedLeafIds(
      this.prisma,
      actor,
      OPS.NETWORK_REPORT_READ,
    );
    if (query.organization_id) {
      // A leaf outside the authorized set is simply absent (no existence leak).
      leafIds = leafIds.filter((id) => id === query.organization_id);
    }
    if (leafIds.length === 0) {
      return {
        data: [],
        meta: { total: 0, limit, hasMore: false, nextCursor: null },
        not_shown: NETWORK_NOT_SHOWN_NOTE,
      };
    }
    const where = {
      tenant_id: actor.tenantId,
      id: { in: leafIds },
      type: { not: 'group' },
    };
    const [leaves, total] = await Promise.all([
      this.prisma.organizations.findMany({
        where: {
          ...where,
          ...(query.after ? { id: { in: leafIds, gt: query.after } } : {}),
        },
        select: { id: true, name: true },
        orderBy: { id: 'asc' },
        take: limit + 1,
      }),
      this.prisma.organizations.count({ where }),
    ]);
    const page = toIdCursorPage(leaves, limit, total);
    const lines = await this.linesFor(
      actor.tenantId,
      page.data.map((leaf) => leaf.id),
    );
    return {
      data: page.data.map((leaf) => ({
        organization_id: leaf.id,
        name: leaf.name,
        lines: lines.get(leaf.id) ?? [],
      })),
      meta: page.meta,
      not_shown: NETWORK_NOT_SHOWN_NOTE,
    };
  }

  /** Per-leaf, per-currency, per-status Decimal totals for one page of leaves. */
  private async linesFor(tenantId: string, pageLeafIds: string[]) {
    const byLeaf = new Map<string, Line[]>();
    if (pageLeafIds.length === 0) return byLeaf;
    // Bounded by construction: at most 100 leaves x their currencies x statuses.
    const groups = await this.prisma.invoices.groupBy({
      by: ['organization_id', 'currency', 'status'],
      where: {
        tenant_id: tenantId,
        organization_id: { in: pageLeafIds },
        deleted_at: null,
      },
      _count: { _all: true },
      _sum: { total_amount: true, amount_paid: true },
      orderBy: [
        { organization_id: 'asc' },
        { currency: 'asc' },
        { status: 'asc' },
      ],
      take: 5000,
    });
    for (const group of groups) {
      const leafId = group.organization_id;
      if (!leafId) continue;
      const list = byLeaf.get(leafId) ?? [];
      list.push({
        currency: group.currency ?? null,
        status: group.status,
        invoice_count: group._count._all,
        total_amount: (group._sum.total_amount ?? zero).toFixed(2),
        amount_paid: (group._sum.amount_paid ?? zero).toFixed(2),
      });
      byLeaf.set(leafId, list);
    }
    return byLeaf;
  }
}
