import { PrismaService } from '../prisma/prisma.service';
import { StripeRefundDto } from './dto/payments-gateway.dto';

export function findStripeRefundPayment(
  prisma: PrismaService,
  tenantId: string,
  dto: StripeRefundDto,
) {
  return prisma.payments.findFirst({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      OR: [
        { id: dto.transactionId },
        ...(dto.payment_intent_id
          ? [{ payment_reference: dto.payment_intent_id }]
          : []),
      ],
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
