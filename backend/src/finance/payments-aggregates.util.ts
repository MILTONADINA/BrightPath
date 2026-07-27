import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { netCompletedPaymentsByMethod } from './net-payment-analytics.helper';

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

  const payments = await netCompletedPaymentsByMethod(prisma, {
    tenantId: user.tenant_id,
    createdAtGte: dateFilter.gte as Date | undefined,
    createdAtLte: dateFilter.lte as Date | undefined,
  });

  return payments.map((p) => ({
    method: p.method,
    amount: p.amount,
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
