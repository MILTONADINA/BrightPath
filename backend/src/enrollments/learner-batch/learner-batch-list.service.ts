/**
 * Feature 96 FR-019: the onboarding batches of one school, newest first.
 * service_role bypasses RLS, so every read carries the tenant AND the school,
 * and the school must be one the caller's live grants name.
 */
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  decodeListCursorId,
  encodeListCursor,
} from '../../common/bound-list-cursor.helper';
import { assertScopeCoversOrganization } from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  type LearnerBatchListDto,
  type LearnerBatchListQueryDto,
} from './dto/learner-batch-list.dto';
import {
  learnerBatchGrantScope,
  type LearnerBatchActor,
} from './learner-batch-scope.helper';

const DEFAULT_LIMIT = 25;

@Injectable()
export class LearnerBatchListService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    actor: LearnerBatchActor,
    query: LearnerBatchListQueryDto,
  ): Promise<LearnerBatchListDto> {
    const scope = await learnerBatchGrantScope(this.prisma, actor);
    assertScopeCoversOrganization(scope, query.organization_id, 'that school');
    const limit = query.limit ?? DEFAULT_LIMIT;
    const binding = {
      endpoint: 'GET /enrollments/batches',
      keyKind: 'id' as const,
      filter: {
        organization_id: query.organization_id,
        principal_id: actor.actorId,
      },
      tenantId: actor.tenantId,
      schoolIds: [query.organization_id],
    };
    const after = decodeListCursorId(query.cursor, binding);
    const where = {
      tenant_id: actor.tenantId,
      organization_id: query.organization_id,
      operation: 'learner-onboard',
    };
    const anchor = after
      ? await this.prisma.learner_batches.findFirst({
          where: { ...where, id: after },
          select: { id: true, created_at: true },
        })
      : null;
    const found =
      after && !anchor
        ? []
        : await this.prisma.learner_batches.findMany({
            where: anchor
              ? {
                  ...where,
                  OR: [
                    { created_at: { lt: anchor.created_at } },
                    { created_at: anchor.created_at, id: { lt: anchor.id } },
                  ],
                }
              : where,
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            take: limit + 1,
            select: {
              id: true,
              created_at: true,
              created_by: true,
              state: true,
            },
          });
    const page = found.slice(0, limit);
    const names = await this.creatorNames(
      actor.tenantId,
      page.map((b) => b.created_by),
    );
    const counts = await this.counts(
      actor.tenantId,
      query.organization_id,
      page.map((b) => b.id),
    );
    const hasMore = found.length > limit;
    return {
      data: page.map((batch) => {
        const { total, placed } = counts.get(batch.id) ?? {
          total: 0,
          placed: 0,
        };
        return {
          batch_id: batch.id,
          created_at: batch.created_at.toISOString(),
          created_by_name: names.get(batch.created_by) ?? '',
          state: batch.state,
          counts: { total, placed, unplaced: total - placed },
        };
      }),
      pagination: 'LIVE_KEYSET',
      meta: {
        limit,
        hasMore,
        nextCursor: hasMore
          ? encodeListCursor(page[page.length - 1].id, binding)
          : null,
      },
    };
  }

  private async creatorNames(tenantId: string, ids: string[]) {
    const unique = [...new Set(ids)];
    const users = unique.length
      ? await this.prisma.public_users.findMany({
          where: { tenant_id: tenantId, id: { in: unique } },
          select: { id: true, first_name: true, last_name: true },
          take: unique.length,
        })
      : [];
    return new Map(
      users.map((u) => [
        u.id,
        [u.first_name, u.last_name].filter(Boolean).join(' '),
      ]),
    );
  }

  /** Learners each batch created, and how many of them hold an open membership. */
  private async counts(
    tenantId: string,
    organizationId: string,
    batchIds: string[],
  ) {
    if (batchIds.length === 0)
      return new Map<string, { total: number; placed: number }>();
    const rows = await this.prisma.$queryRaw<
      { batch_id: string; total: number; placed: number }[]
    >(Prisma.sql`
      SELECT i.batch_id::text AS batch_id, count(*)::integer AS total,
             count(*) FILTER (WHERE EXISTS (
               SELECT 1 FROM public.enrolment_memberships m
                WHERE m.tenant_id = i.tenant_id
                  AND m.organization_id = i.organization_id
                  AND m.learner_id = i.student_id
                  AND m.status = 'active'
                  AND NOT EXISTS (
                    SELECT 1 FROM public.enrolment_membership_ends e
                     WHERE e.tenant_id = m.tenant_id
                       AND e.organization_id = m.organization_id
                       AND e.membership_id = m.id)))::integer AS placed
        FROM public.learner_batch_items i
       WHERE i.tenant_id = ${tenantId}::uuid
         AND i.organization_id = ${organizationId}::uuid
         AND i.batch_id IN (${Prisma.join(batchIds.map((id) => Prisma.sql`${id}::uuid`))})
         AND i.outcome = 'committed'
         AND i.student_id IS NOT NULL
       GROUP BY i.batch_id`);
    return new Map(
      rows.map((r) => [r.batch_id, { total: r.total, placed: r.placed }]),
    );
  }
}
