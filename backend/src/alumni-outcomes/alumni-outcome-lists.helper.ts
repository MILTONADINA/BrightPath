/** Feature 49: the keyset pages the metric and cohort screens pick from. */
import type { PrismaService } from '../prisma/prisma.service';
import {
  AlumniOutcomesContext,
  boundedLimit,
  leafWhere,
} from './alumni-outcomes-scope.helper';
import type { AlumniOutcomesChapterListQueryDto as PageQuery } from './dto/alumni-outcomes-geography.dto';

function pageOf<R extends { id: string }>(rows: R[], limit: number) {
  const data = rows.slice(0, limit);
  return {
    pagination: 'LIVE_KEYSET' as const,
    data,
    next_cursor: rows.length > limit ? data[data.length - 1].id : null,
  };
}

function window(ctx: AlumniOutcomesContext, query: PageQuery) {
  const limit = boundedLimit(query.limit);
  return {
    limit,
    args: {
      where: {
        ...leafWhere(ctx),
        ...(query.after && { id: { gt: query.after } }),
      },
      orderBy: { id: 'asc' as const },
      take: limit + 1,
    },
  };
}

export async function metricListPage(
  prisma: PrismaService,
  ctx: AlumniOutcomesContext,
  query: PageQuery,
) {
  const { limit, args } = window(ctx, query);
  const rows = await prisma.alumni_metric_definitions.findMany({
    ...args,
    select: {
      id: true,
      name: true,
      state: true,
      version: true,
      kill_switch_engaged: true,
    },
  });
  return pageOf(rows, limit);
}

export async function cohortListPage(
  prisma: PrismaService,
  ctx: AlumniOutcomesContext,
  query: PageQuery,
) {
  const { limit, args } = window(ctx, query);
  const rows = await prisma.alumni_outcome_cohorts.findMany({
    ...args,
    select: {
      id: true,
      purpose: true,
      period_start: true,
      period_end: true,
      graduation_year_from: true,
      graduation_year_to: true,
    },
  });
  return pageOf(
    rows.map((row) => ({
      ...row,
      period_start: row.period_start.toISOString().slice(0, 10),
      period_end: row.period_end.toISOString().slice(0, 10),
    })),
    limit,
  );
}
