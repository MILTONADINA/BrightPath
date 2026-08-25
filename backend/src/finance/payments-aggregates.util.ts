import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { netCompletedPaymentsByMethod } from './net-payment-analytics.helper';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * Aggregate/utility payment reads extracted verbatim from PaymentsQueryService
 * to honour the god-files limit. Behaviour, tenant scoping, and return shapes
 * are unchanged; the service delegates to these.
 */

/** Read-only rollup for the payments dashboard; not a persisted shape. */
export interface PaymentMethodRollup {
  method: string | null;
  amount: number; // justified: display-only, never persisted
}

export async function paymentsByMethod(
  prisma: PrismaService,
  userId: string,
  startDate?: string,
  endDate?: string,
  actorScope?: ActorOrganizationScope,
): Promise<PaymentMethodRollup[]> {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user?.tenant_id) return [];

  const dateFilter: Prisma.DateTimeFilter = {};
  if (startDate) dateFilter.gte = new Date(startDate);
  if (endDate) dateFilter.lte = new Date(endDate);

  // One denomination only — payments.currency defaults to KES, so a tenant
  // that switched units holds both and a per-method sum over the two is a
  // number in neither.
  const payments = await netCompletedPaymentsByMethod(prisma, {
    tenantId: user.tenant_id,
    currency: await resolveTenantCurrency(prisma, user.tenant_id),
    createdAtGte: dateFilter.gte as Date | undefined,
    createdAtLte: dateFilter.lte as Date | undefined,
    actorScope,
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
