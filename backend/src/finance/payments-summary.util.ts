import { PrismaService } from '../prisma/prisma.service';
import { sumNetCompletedPayments } from './net-payment-analytics.helper';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';

/**
 * Unbounded sum of a student's COMPLETED (settled) payments, tenant-scoped.
 *
 * The financial-summary endpoint previously computed totalPaid by reducing over
 * the 100-row-capped findAll display list, while totalInvoiced used an unbounded
 * aggregate — so a student with >100 completed installments had their paid total
 * truncated, overstating the balance and driving phantom dunning. This mirrors
 * invoices.sumTotalForStudent so both sides of the balance are full aggregates.
 */
export async function sumCompletedPaymentsForStudent(
  prisma: PrismaService,
  userId: string,
  studentId: string,
): Promise<string> {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user?.tenant_id) return '0.00';
  const currency = await resolveTenantCurrency(prisma, user.tenant_id);

  return sumNetCompletedPayments(prisma, {
    tenantId: user.tenant_id,
    // INV-MONEY-003: a scalar student total must be one denomination; the old
    // omission summed every historical payment currency into one number.
    currency,
    studentId,
  });
}
