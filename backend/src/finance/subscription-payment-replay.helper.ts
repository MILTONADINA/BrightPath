import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { RecordSubscriptionPaymentDto } from './dto/finance-writes.dto';
import { PLATFORM_DEFAULT_CURRENCY } from './currency-default';
import type { SubscriptionPaymentReplay } from './subscription-payment-idempotency.helper';
import { normalizeSubscriptionPaymentMethod } from './subscription-payment-method.helper';

/** A replay is success only when the persisted terminal effect is the same intent. */
export function completedSubscriptionPaymentReplay(
  existing: SubscriptionPaymentReplay,
  dto: RecordSubscriptionPaymentDto,
  currency: string,
) {
  const sameIntent =
    new Prisma.Decimal(existing.amount as Prisma.Decimal.Value).equals(
      dto.amount,
    ) &&
    (existing.currency ?? PLATFORM_DEFAULT_CURRENCY).toUpperCase() ===
      currency &&
    normalizeSubscriptionPaymentMethod(existing.payment_method) ===
      normalizeSubscriptionPaymentMethod(dto.method);
  if (!sameIntent) {
    throw new ConflictException(
      'Transaction id was already used for a different payment intent',
    );
  }
  if ((existing.status ?? '').toLowerCase() !== 'completed') {
    throw new ConflictException(
      'The payment operation exists but has not completed',
    );
  }
  return { paymentId: existing.id };
}
