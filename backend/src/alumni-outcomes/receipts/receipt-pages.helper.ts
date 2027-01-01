/** Keyset pages of the school's receipts and measures, at most 100. */
import type { PrismaService } from '../../prisma/prisma.service';
import { leafWhere } from '../alumni-outcomes-scope.helper';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import { receiptViews } from './receipt-view.helper';

interface PageQuery {
  limit?: number;
  after?: string;
}

function cut<T extends { id: string }>(rows: T[], size: number) {
  const page = rows.slice(0, size);
  return {
    page,
    next_cursor: rows.length > size ? page[page.length - 1].id : null,
  };
}

export async function receiptPage(
  db: PrismaService,
  ctx: AlumniOutcomesContext,
  { limit = 25, after }: PageQuery,
) {
  const size = Math.min(limit, 100);
  const rows = await db.alumni_evidence_receipts.findMany({
    where: { ...leafWhere(ctx), ...(after && { id: { gt: after } }) },
    orderBy: { id: 'asc' },
    take: size + 1,
  });
  const { page, next_cursor } = cut(rows, size);
  return {
    pagination: 'LIVE_KEYSET' as const,
    data: await receiptViews(db, ctx, page),
    next_cursor,
  };
}

export async function measurePage(
  db: PrismaService,
  ctx: AlumniOutcomesContext,
  { limit = 25, after }: PageQuery,
) {
  const size = Math.min(limit, 100);
  const rows = await db.alumni_metric_definitions.findMany({
    where: {
      ...leafWhere(ctx),
      state: 'ACTIVE',
      ...(after && { id: { gt: after } }),
    },
    select: { id: true, name: true, purpose: true },
    orderBy: { id: 'asc' },
    take: size + 1,
  });
  const { page, next_cursor } = cut(rows, size);
  return { pagination: 'LIVE_KEYSET' as const, data: page, next_cursor };
}
