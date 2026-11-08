import { Prisma } from '@prisma/client';
import { UpdatePaymentDto } from './dto/update-payment.dto';

/**
 * Maps the validated PATCH /finance/payments/{id} body to the Prisma update
 * input. Extracted from the controller to keep it under its line cap.
 */
export function paymentUpdateData(
  dto: UpdatePaymentDto,
): Prisma.paymentsUncheckedUpdateInput {
  const { payment_date, metadata, ...rest } = dto;
  return {
    ...rest,
    ...(payment_date ? { payment_date } : {}),
    ...(metadata !== undefined
      ? { metadata: metadata as Prisma.InputJsonValue }
      : {}),
  };
}
