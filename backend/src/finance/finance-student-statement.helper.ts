import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

// Voided and not-yet-obligation invoices do not contribute to the balance.
const NON_OWING_STATUSES = ['cancelled', 'refunded', 'draft'];

export async function getStudentStatementSnapshot(
  prisma: PrismaService,
  tenantId: string | null,
  studentId: string,
  limit: number,
) {
  const safeLimit = Math.min(Math.max(1, Number(limit) || 100), 100);
  const empty = {
    invoices: [] as unknown[],
    payments: [] as unknown[],
    summary: { totalInvoiced: 0, totalPaid: 0, totalOutstanding: 0 },
  };
  if (!tenantId) {
    return {
      data: empty,
      meta: {
        total: 0,
        limit: safeLimit,
        hasMore: false,
        nextCursor: null,
      },
    };
  }

  const invoiceWhere: Prisma.invoicesWhereInput = {
    tenant_id: tenantId,
    student_id: studentId,
    deleted_at: null,
  };
  const paymentWhere: Prisma.paymentsWhereInput = {
    tenant_id: tenantId,
    student_id: studentId,
    deleted_at: null,
  };
  const owingWhere = {
    ...invoiceWhere,
    status: { notIn: NON_OWING_STATUSES },
  };
  return prisma.$transaction(
    async (tx) => {
      const [invoices, payments, ledgerAgg] = await Promise.all([
        loadAllRows(safeLimit, (after) =>
          tx.invoices.findMany({
            where: invoiceWhere,
            take: safeLimit,
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            ...(after ? { cursor: { id: after }, skip: 1 } : {}),
          }),
        ),
        loadAllRows(safeLimit, (after) =>
          tx.payments.findMany({
            where: paymentWhere,
            take: safeLimit,
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            ...(after ? { cursor: { id: after }, skip: 1 } : {}),
          }),
        ),
        tx.invoices.aggregate({
          where: owingWhere,
          _sum: { total_amount: true, amount_paid: true },
        }),
      ]);
      const totalInvoiced = Number(ledgerAgg._sum.total_amount ?? 0);
      const totalPaid = Number(ledgerAgg._sum.amount_paid ?? 0);
      return {
        data: {
          invoices,
          payments,
          summary: {
            totalInvoiced,
            totalPaid,
            totalOutstanding: totalInvoiced - totalPaid,
          },
        },
        meta: {
          total: Math.max(invoices.length, payments.length),
          limit: safeLimit,
          hasMore: false,
          nextCursor: null,
        },
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
}

async function loadAllRows<T extends { id: string }>(
  limit: number,
  fetchPage: (after?: string) => Promise<T[]>,
): Promise<T[]> {
  const rows: T[] = [];
  let after: string | undefined;
  for (;;) {
    const page = await fetchPage(after);
    rows.push(...page);
    if (page.length < limit) return rows;
    after = page[page.length - 1].id;
  }
}
