import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  clampJourneyLimit,
  resolveJourneyScope,
  scopeWhere,
} from './asj-context.helper';
import { advisoryFor, type ThresholdItem } from './asj-acquisition.helper';

/** Items examined per job pass; the job resumes from the returned cursor. */
export const ADVISORY_JOB_BATCH = 500;

/**
 * FR-009: replenishment thresholds produce advisories only. This service has
 * no ordering, purchasing or payment path; the advisory row has no order
 * columns. AssetJourneyAdvisoriesJob (asj-advisories.job.ts) invokes it per
 * tenant and school leaf; that job is admission-gated and disabled until a
 * signed profile admits 'asset.advisory.evaluate'.
 */
@Injectable()
export class AssetJourneyAdvisoriesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Job body: one bounded pass over a leaf's active store items. */
  async evaluateThresholds(
    tenantId: string,
    organizationId: string,
    afterId: string | null = null,
  ): Promise<{ created: number; nextCursor: string | null }> {
    const items = await this.prisma.$queryRaw<ThresholdItem[]>(Prisma.sql`
      SELECT id, organization_id, current_quantity, min_stock_level, unit, updated_at
      FROM public.store_items
      WHERE tenant_id = ${tenantId}::uuid
        AND organization_id = ${organizationId}::uuid
        AND is_active = true
        AND (${afterId}::uuid IS NULL OR id > ${afterId}::uuid)
      ORDER BY id ASC
      LIMIT ${ADVISORY_JOB_BATCH}
    `);
    const advisories = items
      .map((item) => advisoryFor(item))
      .filter((a): a is NonNullable<typeof a> => a !== null);
    const result = advisories.length
      ? await this.prisma.stock_advisories.createMany({
          data: advisories.map((a) => ({
            tenant_id: tenantId,
            organization_id: a.organizationId,
            item_id: a.itemId,
            threshold: a.threshold,
            observed: a.observed,
            unit: a.unit,
            source_version: a.sourceVersion,
          })),
          skipDuplicates: true,
        })
      : { count: 0 };
    const nextCursor =
      items.length === ADVISORY_JOB_BATCH ? (items.at(-1)?.id ?? null) : null;
    return { created: result.count, nextCursor };
  }

  async list(
    actorId: string,
    organizationId: string,
    limit?: number,
    cursor?: string,
  ) {
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'asset.advisory.view',
      organizationId,
    );
    const take = clampJourneyLimit(limit);
    const rows = await this.prisma.stock_advisories.findMany({
      where: {
        ...scopeWhere(scope),
        ...(cursor ? { id: { lt: cursor } } : {}),
      },
      orderBy: { id: 'desc' },
      take: take + 1,
    });
    const hasMore = rows.length > take;
    const data = rows.slice(0, take);
    return {
      data,
      meta: {
        limit: take,
        hasMore,
        nextCursor: hasMore ? data.at(-1)?.id : null,
      },
    };
  }
}
