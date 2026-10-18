import { PrismaService } from '../prisma/prisma.service';
import { StripeRefundDto } from './dto/payments-gateway.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';
import { Prisma } from '@prisma/client';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';

export async function findStripeRefundPayment(
  prisma: PrismaService,
  tenantId: string,
  dto: StripeRefundDto,
  actorScope?: ActorOrganizationScope,
) {
  const payment = await readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Stripe refund payment lookup',
      actorScope,
      paymentFilter: Prisma.sql`
        AND integrity_base_payment.id = ${dto.transactionId}::uuid
        AND integrity_base_payment.status IN ('completed', 'paid')
        AND integrity_base_payment.payment_method = 'stripe'
        ${dto.payment_intent_id ? Prisma.sql`AND integrity_base_payment.payment_reference = ${dto.payment_intent_id}` : Prisma.empty}
        ${dto.amount != null ? Prisma.sql`AND integrity_base_payment.amount >= ${dto.amount}` : Prisma.empty}
        AND NOT EXISTS (
          SELECT 1 FROM refunds integrity_refund
          WHERE integrity_refund.payment_id = integrity_base_payment.id
            AND integrity_refund.deleted_at IS NULL
            AND integrity_refund.status <> 'rejected'
        )
      `,
    },
    (tx) =>
      tx.payments.findFirst({
        where: {
          id: dto.transactionId,
          tenant_id: tenantId,
          deleted_at: null,
          status: { in: ['completed', 'paid'] },
          payment_method: 'stripe',
          ...paymentOrganizationWhere(actorScope, tenantId),
          // Do not race an open/manual refund workflow with a second real Stripe
          // disbursement for the same capture.
          refunds: {
            none: { status: { not: 'rejected' }, deleted_at: null },
          },
          // transactionId and PaymentIntent describe the SAME charge. The old OR
          // let a caller refund intent B while reversing payment/invoice A locally.
          ...(dto.payment_intent_id
            ? { payment_reference: dto.payment_intent_id }
            : {}),
          // Stripe rejects an over-refund, but reject it before any external money
          // movement so a stale/mistyped amount cannot desynchronise the ledger.
          ...(dto.amount != null ? { amount: { gte: dto.amount } } : {}),
        },
        select: {
          id: true,
          payment_reference: true,
          currency: true,
          amount: true,
          invoice_id: true,
          status: true,
          invoices: { select: { currency: true, tenant_id: true } },
        },
      }),
  );
  if (!payment) return null;
  // New provider rows persist this value directly. For legacy invoice-linked
  // rows, the payments column may merely contain its KES default, so the linked
  // same-tenant invoice is the authoritative denomination for refund units.
  if (payment.invoices && payment.invoices.tenant_id !== tenantId) return null;
  const { invoices, ...row } = payment;
  return { ...row, currency: invoices?.currency ?? row.currency };
}
