import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_CURRENCY } from './currency-default';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { foldLedgerGroups, toReportRow } from './report-currency.helper';

export interface TermReportPageRequest {
  limit?: number;
  after?: string;
}

const limitFor = (value?: number) =>
  Math.min(Math.max(1, Number(value) || 100), 100);

const empty = (limit: number) => ({
  totalExpected: '0.00',
  totalCollected: '0.00',
  totalOutstanding: '0.00',
  paidCount: 0,
  pendingCount: 0,
  overdueCount: 0,
  currency: DEFAULT_CURRENCY,
  mixedCurrency: false,
  collectionRate: '0.0',
  currencyTotals: [],
  invoices: [],
  meta: { total: 0, limit, hasMore: false, nextCursor: null },
});

export async function loadTermFinancialReport(
  prisma: PrismaService,
  userId: string,
  termId: string,
  actorScope?: ActorOrganizationScope,
  request: TermReportPageRequest = {},
) {
  const limit = limitFor(request.limit);
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) return empty(limit);
  const tenantId = profile.tenant_id;
  const where = {
    tenant_id: tenantId,
    term_id: termId,
    deleted_at: null,
    status: { in: [...OUTSTANDING_INVOICE_STATUSES, 'paid'] },
    ...invoiceOrganizationWhere(actorScope),
  };
  const cursor = decodeCreatedAtCursor(request.after);

  return prisma.$transaction(
    async (tx) => {
      const [rows, total, groups, tenant] = await Promise.all([
        tx.invoices.findMany({
          where,
          select: {
            id: true,
            invoice_number: true,
            total_amount: true,
            amount_paid: true,
            currency: true,
            status: true,
            student_id: true,
            due_date: true,
            created_at: true,
            students: {
              select: {
                first_name: true,
                last_name: true,
                admission_number: true,
              },
            },
          },
          take: limit + 1,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          ...createdAtCursorArgs(cursor),
        }),
        tx.invoices.count({ where }),
        tx.invoices.groupBy({
          by: ['status', 'currency'],
          where,
          _sum: { total_amount: true, amount_paid: true },
          _count: { _all: true },
        }),
        tx.tenants.findUnique({
          where: { id: tenantId },
          select: { currency: true },
        }),
      ]);
      const fold = foldLedgerGroups(
        groups,
        tenant?.currency ?? DEFAULT_CURRENCY,
      );
      const page = toCursorPage(rows, limit, total);
      return {
        totalExpected: fold.totalExpected,
        totalCollected: fold.totalCollected,
        totalOutstanding: fold.totalOutstanding,
        paidCount: fold.paidCount,
        pendingCount: fold.pendingCount,
        overdueCount: fold.overdueCount,
        currency: fold.currency,
        mixedCurrency: fold.mixedCurrency,
        collectionRate: fold.collectionRate,
        currencyTotals: fold.currencyTotals,
        invoices: page.data.map(toReportRow),
        meta: page.meta,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 10_000,
    },
  );
}
