import { Prisma } from '@prisma/client';
import { assertScopedUuidPaginationAnchor } from '../common/scoped-pagination-anchor.helper';
import { PrismaService } from '../prisma/prisma.service';
import { enabledFeeReminderRuleWhere } from './fee-reminder-rule-status.helper';
import {
  EMPTY_FEE_REMINDER_RULE_GENERATION,
  feeReminderRuleListGeneration,
} from './fee-reminder-rule-list-generation.helper';
import {
  assertSameReportGeneration,
  decodeReportGenerationCursor,
  toGenerationBoundPage,
} from './report-generation-cursor.helper';

export type FeeReminderRulesPageRequest = { limit?: number; after?: string };

export const emptyFeeReminderRulesPage = (limit: number) => ({
  data: [],
  meta: {
    total: 0,
    activeTotal: 0,
    limit,
    hasMore: false,
    nextCursor: null,
    generation: EMPTY_FEE_REMINDER_RULE_GENERATION,
  },
});

export async function listFeeReminderRulesPage(
  prisma: PrismaService,
  tenantId: string,
  request: FeeReminderRulesPageRequest,
) {
  const limit = Math.min(Math.max(request.limit ?? 100, 1), 100);
  const where = { tenant_id: tenantId };
  const cursor = decodeReportGenerationCursor(request.after);
  return prisma.$transaction(
    async (tx) => {
      await assertScopedUuidPaginationAnchor(cursor, (id) =>
        tx.fee_reminder_rules.findFirst({
          where: { id, tenant_id: tenantId },
          select: { id: true },
        }),
      );
      const generation = await feeReminderRuleListGeneration(tx, tenantId);
      assertSameReportGeneration(cursor, generation);
      const [rows, total, activeTotal] = await Promise.all([
        tx.fee_reminder_rules.findMany({
          where,
          take: limit + 1,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          ...(cursor ? { cursor: { id: cursor.id }, skip: 0 } : {}),
        }),
        tx.fee_reminder_rules.count({ where }),
        tx.fee_reminder_rules.count({
          where: { ...where, ...enabledFeeReminderRuleWhere() },
        }),
      ]);
      const page = toGenerationBoundPage(rows, limit, total, generation);
      return { ...page, meta: { ...page.meta, activeTotal } };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 10_000,
    },
  );
}
