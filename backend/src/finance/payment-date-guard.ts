import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

/**
 * R120-27 — INV-TIME-001. Refuse a payment dated after the TENANT's calendar
 * today.
 *
 * `payments.payment_date` is `@db.Date` (baseline DDL:
 * `"payment_date" DATE NOT NULL`) and `CreatePaymentDto.payment_date` is only
 * `@IsNotEmpty() @IsDateString()` — nothing bounded it. A KES 120,000 receipt
 * keyed with a mistyped year ("2027-08-15") was accepted and then counted in
 * the finance dashboard's "Collected this month" MRR tile every month until
 * that date arrived, while being excluded from previous_mrr — so
 * growth_percentage was skewed as well. Money that has been received is dated
 * today or earlier; a future date is always a typo.
 *
 * The bound must be the TENANT's calendar day, not UTC's: attendance learned
 * this the hard way (attendance-tenant-day.helper.ts). A UTC-today bound
 * rejects the legitimate tenant-local today for every UTC+ tenant for the first
 * hours of its day — 1h in Lagos, 3h in Nairobi, 4h in Port Louis — which is
 * precisely the working morning when fee payments are recorded.
 *
 * Deliberately NO lower bound: back-dating a historical receipt during a
 * migration or a late reconciliation is legitimate finance work, unlike
 * back-dating attendance.
 */
export async function assertPaymentDateNotFuture(
  prisma: PrismaService,
  tenantId: string,
  paymentDate: Prisma.paymentsUncheckedCreateInput['payment_date'],
): Promise<void> {
  const day = paymentDayString(paymentDate);
  if (!day) return;
  const tenantToday = await resolveTenantLocalDate(prisma, tenantId);
  // Lexicographic comparison is exact for zero-padded YYYY-MM-DD.
  if (day > tenantToday) {
    throw new BadRequestException(
      `payment_date ${day} is in the future (tenant calendar date is ` +
        `${tenantToday}); a recorded payment cannot be dated ahead of today`,
    );
  }
}

/**
 * The submitted value's calendar day as `YYYY-MM-DD`, or null when there is
 * nothing to bound. A `Date` is read in UTC because that is how Prisma hands a
 * `@db.Date` value to Postgres, and a string is sliced rather than re-parsed so
 * an offset-less datetime cannot be re-interpreted in the server's zone.
 */
function paymentDayString(
  value: Prisma.paymentsUncheckedCreateInput['payment_date'],
): string | null {
  if (value == null) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? null
      : value.toISOString().slice(0, 10);
  }
  if (typeof value !== 'string') return null;
  return /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null;
}
