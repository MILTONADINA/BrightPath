import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  SUBSCRIPTION_PAYMENT_METHODS,
  type RecordSubscriptionPaymentDto,
} from './dto/finance-writes.dto';

export function normalizeSubscriptionPaymentMethod(method: string): string {
  return method === 'bank' ? 'bank_transfer' : method;
}

/** Provider/manual settlement rules applied again below the HTTP DTO boundary. */
export function assertSubscriptionPaymentMethod(
  dto: RecordSubscriptionPaymentDto,
  currency: string,
): string {
  if (
    !(SUBSCRIPTION_PAYMENT_METHODS as readonly string[]).includes(dto.method)
  ) {
    throw new BadRequestException('Unsupported subscription payment method');
  }
  const method = normalizeSubscriptionPaymentMethod(dto.method);
  if (method === 'mpesa') {
    if (currency !== 'KES') {
      throw new BadRequestException('M-Pesa subscription payments require KES');
    }
    if (!new Prisma.Decimal(dto.amount).isInteger()) {
      throw new BadRequestException(
        'M-Pesa subscription payments require whole KES units',
      );
    }
  }
  return method;
}
