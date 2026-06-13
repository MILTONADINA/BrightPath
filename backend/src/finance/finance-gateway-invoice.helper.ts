import { PrismaService } from '../prisma/prisma.service';

export interface ChargeContext {
  studentId: string;
  balance: number;
  currency: string;
}

/**
 * Resolve a fee invoice's outstanding balance + currency, tenant-scoped, for a
 * payment-gateway charge. Returns null when the invoice is not in the tenant.
 * Shared by the student-fee gateway initiators so the charged amount and
 * currency are anchored to the invoice, not to client-supplied values.
 */
export async function resolveChargeContext(
  prisma: PrismaService,
  tenantId: string,
  invoiceId: string,
): Promise<ChargeContext | null> {
  const inv = await prisma.invoices.findFirst({
    where: { id: invoiceId, tenant_id: tenantId },
    select: {
      student_id: true,
      total_amount: true,
      amount_paid: true,
      currency: true,
    },
  });
  if (!inv) return null;
  const balance =
    Math.round(
      (Number(inv.total_amount) - (Number(inv.amount_paid) || 0)) * 100,
    ) / 100;
  return {
    studentId: inv.student_id,
    balance: Math.max(0, balance),
    currency: (inv.currency || 'KES').toLowerCase(),
  };
}

/**
 * A client-supplied charge amount is valid only when positive and not exceeding
 * the invoice's outstanding balance (a tiny epsilon tolerates float rounding).
 * Blocks both zero/negative amounts and overcharging beyond what is owed.
 */
export function isValidChargeAmount(amount: number, balance: number): boolean {
  return Number.isFinite(amount) && amount > 0 && amount <= balance + 0.001;
}
