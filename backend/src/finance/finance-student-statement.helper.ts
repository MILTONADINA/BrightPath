import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

// Voided and not-yet-obligation invoices do not contribute to the balance.
const NON_OWING_STATUSES = ['cancelled', 'refunded', 'draft'];

export async function getStudentStatementPage(
  prisma: PrismaService,
  tenantId: string | null,
  studentId: string,
  page: number,
  limit: number,
) {
  const empty = {
    invoices: [] as unknown[],
    payments: [] as unknown[],
    summary: { totalInvoiced: 0, totalPaid: 0, totalOutstanding: 0 },
  };
  if (!tenantId) {
    return {
      data: empty,
      meta: { total: 0, page, limit, hasMore: false },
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
  const skip = (page - 1) * limit;
  const [invoices, payments, invoiceTotal, paymentTotal, ledgerAgg] =
    await Promise.all([
      prisma.invoices.findMany({
        where: invoiceWhere,
        skip,
        take: limit,
        orderBy: [{ issue_date: 'desc' }, { id: 'desc' }],
      }),
      prisma.payments.findMany({
        where: paymentWhere,
        skip,
        take: limit,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      }),
      prisma.invoices.count({ where: invoiceWhere }),
      prisma.payments.count({ where: paymentWhere }),
      // Totals remain an unbounded aggregate over the owing invoice ledger.
      prisma.invoices.aggregate({
        where: owingWhere,
        _sum: { total_amount: true, amount_paid: true },
      }),
    ]);
  const totalInvoiced = Number(ledgerAgg._sum.total_amount ?? 0);
  const totalPaid = Number(ledgerAgg._sum.amount_paid ?? 0);
  const total = Math.max(invoiceTotal, paymentTotal);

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
    meta: { total, page, limit, hasMore: page * limit < total },
  };
}
