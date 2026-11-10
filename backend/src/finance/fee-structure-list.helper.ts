import { Prisma } from '@prisma/client';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { scopeDigest, transactionAsOf } from '../common/list-snapshot.helper';
import { assertFeeStructureGradePairs } from './fee-structure-grade-pair.helper';

export interface FeeStructurePageRequest {
  limit?: number;
  after?: string;
}

export function emptyFeeStructurePage(request: FeeStructurePageRequest) {
  const limit = normalizeLimit(request.limit);
  return {
    data: [],
    meta: { total: 0, limit, hasMore: false, nextCursor: null },
  };
}

/** Stable, tenant-filtered fee catalog page with authoritative continuation. */
export function listFeeStructurePage(
  prisma: PrismaService,
  where: Prisma.fee_structuresWhereInput,
  request: FeeStructurePageRequest,
) {
  const limit = normalizeLimit(request.limit);
  const cursor = decodeCreatedAtCursor(request.after);
  return prisma.$transaction(
    async (tx) => {
      // US-52.1 / FR-001 / FR-002: rows and cohort count share this snapshot.
      const asOf = await transactionAsOf(tx);
      const [rows, total] = await Promise.all([
        tx.fee_structures.findMany({
          where,
          take: limit + 1,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          ...createdAtCursorArgs(cursor),
          include: { grade_levels: true },
        }),
        tx.fee_structures.count({ where }),
      ]);
      assertFeeStructureGradePairs(rows);
      const page = toCursorPage(rows, limit, total);
      return {
        ...page,
        meta: {
          ...page.meta,
          cohort_total: total,
          page_count: page.data.length,
          completeness: 'SNAPSHOT' as const,
          as_of: asOf,
          scope_digest: scopeDigest({ where }),
        },
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 10_000,
    },
  );
}

function normalizeLimit(value?: number): number {
  return Math.min(Math.max(1, Number(value) || 25), 100); // justified: bounded pagination count, not money.
}
