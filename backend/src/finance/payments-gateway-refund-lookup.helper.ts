import { PrismaService } from '../prisma/prisma.service';
import { StripeRefundDto } from './dto/payments-gateway.dto';

export function findStripeRefundPayment(
  prisma: PrismaService,
  tenantId: string,
  dto: StripeRefundDto,
) {
  return prisma.payments.findFirst({
    where: {
      id: dto.transactionId,
      tenant_id: tenantId,
      deleted_at: null,
      status: { in: ['completed', 'paid'] },
      payment_method: 'stripe',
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
    },
  });
}
