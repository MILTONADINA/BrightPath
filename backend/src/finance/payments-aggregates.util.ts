import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Aggregate/utility payment reads extracted verbatim from PaymentsQueryService
 * to honour the god-files limit. Behaviour, tenant scoping, and return shapes
 * are unchanged; the service delegates to these.
 */

export async function paymentsByMethod(
  prisma: PrismaService,
  userId: string,
  startDate?: string,
  endDate?: string,
): Promise<{ method: string | null; amount: number }[]> {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user?.tenant_id) return [];

  const dateFilter: Prisma.DateTimeFilter = {};
  if (startDate) dateFilter.gte = new Date(startDate);
  if (endDate) dateFilter.lte = new Date(endDate);

  // R9-12-sib: a payment-method breakdown is a COLLECTED-money rollup, so it
  // must sum only settled rows. Without status:'completed' the table's
  // 'pending'/'initiated' rows (persisted on every M-Pesa/Stripe/MoMo
  // initiation before settlement) plus 'failed'/'refunded'/'voided' rows
  // inflate each method's total. Mirrors finance-analytics.service
  // paymentAnalytics/mrr which gate the same aggregate on status:'completed'.
  const payments = await prisma.payments.groupBy({
    by: ['payment_method'],
    where: {
      tenant_id: user.tenant_id,
      status: 'completed',
      deleted_at: null,
      created_at: startDate || endDate ? dateFilter : undefined,
    },
    _sum: { amount: true },
  });

  return payments.map((p) => ({
    method: p.payment_method,
    amount: Number(p._sum.amount || 0),
  }));
}

export async function verifyReceiptUniqueness(
  prisma: PrismaService,
  receiptNumber: string,
  tenantId: string,
): Promise<boolean> {
  const existing = await prisma.payments.findFirst({
    where: { receipt_number: receiptNumber, tenant_id: tenantId },
    select: { id: true },
  });
  return !existing;
}
