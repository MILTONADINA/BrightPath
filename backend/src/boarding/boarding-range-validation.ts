import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/** Coerce a Prisma Date | string field to a millisecond timestamp (NaN if unparseable). */
function toMs(value: Date | string): number {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

/**
 * Reject an inverted leave window (leave_end strictly before leave_start).
 * DTO only enforces @IsDateString, so ordering must be checked here.
 */
export function assertExeatDateRange(
  leaveStart: Date | string,
  leaveEnd: Date | string,
): void {
  const start = toMs(leaveStart);
  const end = toMs(leaveEnd);
  if (!Number.isNaN(start) && !Number.isNaN(end) && end < start)
    throw new BadRequestException('leave_end cannot be before leave_start');
}

/**
 * Reject an over-payment (amount_paid > total_amount) or an inverted billing
 * window (billing_period_end strictly before billing_period_start).
 */
export function assertMessBillBounds(data: {
  total_amount?: unknown;
  amount_paid?: unknown;
  billing_period_start?: Date | string;
  billing_period_end?: Date | string;
}): void {
  const total = new Prisma.Decimal(data.total_amount as Prisma.Decimal.Value);
  const paid = new Prisma.Decimal(
    (data.amount_paid ?? 0) as Prisma.Decimal.Value,
  );
  if (paid.gt(total))
    throw new BadRequestException('amount_paid cannot exceed total_amount');

  if (data.billing_period_start != null && data.billing_period_end != null) {
    const start = toMs(data.billing_period_start);
    const end = toMs(data.billing_period_end);
    if (!Number.isNaN(start) && !Number.isNaN(end) && end < start)
      throw new BadRequestException(
        'billing_period_end cannot be before billing_period_start',
      );
  }
}
