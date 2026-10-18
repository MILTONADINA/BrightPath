import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { PaginationQueryDto } from '../common/dto/pagination.dto';
import type { SubscriptionPaymentsQueryDto } from './dto/subscription-payments-query.dto';
import { PLATFORM_DEFAULT_CURRENCY } from './currency-default';

async function actorTenant(prisma: PrismaService, userId: string) {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  return profile?.tenant_id ?? null;
}

const emptyPage = (limit: number) => ({
  data: [],
  meta: { total: 0, limit, hasMore: false, nextCursor: null },
});

export async function subscriptionInvoicePage(
  prisma: PrismaService,
  userId: string,
  query: PaginationQueryDto,
) {
  const limit = Math.min(Math.max(1, Number(query.limit) || 25), 100); // justified: bounded subscription-invoice page count, not money.
  const tenantId = await actorTenant(prisma, userId);
  if (!tenantId) return emptyPage(limit);
  const where: Prisma.subscription_invoicesWhereInput = { tenant_id: tenantId };
  const rows = await prisma.subscription_invoices.findMany({
    where,
    ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
    take: limit + 1,
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
  });
  const total = await prisma.subscription_invoices.count({ where });
  const page = toCursorPage(rows, limit, total);
  return {
    ...page,
    data: page.data.map((row) => ({
      id: row.id,
      tenant_id: row.tenant_id,
      invoice_number: row.invoice_number,
      amount: row.total_amount.toFixed(2),
      currency: row.currency ?? PLATFORM_DEFAULT_CURRENCY,
      status: row.status ?? 'pending',
      due_date: row.due_date,
      paid_date: row.paid_at ?? undefined,
      created_at: row.created_at ?? undefined,
      billing_period_start: row.billing_period_start,
      billing_period_end: row.billing_period_end,
    })),
  };
}

export async function subscriptionPaymentPage(
  prisma: PrismaService,
  userId: string,
  query: SubscriptionPaymentsQueryDto,
) {
  const limit = Math.min(Math.max(1, Number(query.limit) || 25), 100); // justified: bounded subscription-payment page count, not money.
  const tenantId = await actorTenant(prisma, userId);
  if (!tenantId) return emptyPage(limit);
  const where: Prisma.subscription_paymentsWhereInput = {
    tenant_id: tenantId,
    ...(query.status ? { status: query.status } : {}),
  };
  const rows = await prisma.subscription_payments.findMany({
    where,
    ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
    take: limit + 1,
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
  });
  const total = await prisma.subscription_payments.count({ where });
  const page = toCursorPage(rows, limit, total);
  return {
    ...page,
    data: page.data.map((row) => ({
      id: row.id,
      invoice_id: row.invoice_id,
      tenant_id: row.tenant_id,
      amount: row.amount.toFixed(2),
      currency: row.currency ?? PLATFORM_DEFAULT_CURRENCY,
      method: row.payment_method,
      status: row.status ?? 'pending',
      transaction_id: row.payment_reference ?? undefined,
      processed_at: row.processed_at,
      created_at: row.created_at,
    })),
  };
}
