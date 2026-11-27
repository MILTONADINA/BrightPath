import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

type PaymentDateInput =
  | Prisma.paymentsUncheckedCreateInput['payment_date']
  | Prisma.paymentsUncheckedUpdateInput['payment_date'];

/**
 * R120-27 — INV-TIME-001. Refuse a payment dated after the TENANT's calendar
 * today.
 *
 * `payments.payment_date` is `@db.Date` (baseline DDL:
 * `"payment_date" DATE NOT NULL`) and `CreatePaymentDto.payment_date` is only
 * `@IsNotEmpty() @IsDateString()` — nothing bounded it. A KES 120,000 receipt
 * keyed with a mistyped year ("2027-08-15") was accepted into a future bucket
 * in monthly-revenue trends and could distort unwindowed payment-ageing
 * analytics. Money that has been received is dated today or earlier; a future
 * date is always a typo.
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
  paymentDate: PaymentDateInput,
): Promise<Date | undefined> {
  const normalized = normalizePaymentDateForWrite(paymentDate);
  if (!normalized) return undefined;
  const day = normalized.toISOString().slice(0, 10);
  const tenantToday = await resolveTenantLocalDate(prisma, tenantId);
  // Lexicographic comparison is exact for zero-padded YYYY-MM-DD.
  if (day > tenantToday) {
    throw new BadRequestException(
      `payment_date ${day} is in the future (tenant calendar date is ` +
        `${tenantToday}); a recorded payment cannot be dated ahead of today`,
    );
  }
  return normalized;
}

/** Normalize a Prisma payment patch/create object in place before persistence. */
export async function normalizePaymentDateFieldForWrite(
  prisma: PrismaService,
  tenantId: string,
  data: { payment_date?: PaymentDateInput },
): Promise<void> {
  if (data.payment_date == null) return;
  const normalized = await assertPaymentDateNotFuture(
    prisma,
    tenantId,
    data.payment_date,
  );
  if (normalized) data.payment_date = normalized;
}

/**
 * Convert the supplied value to the exact UTC calendar day Prisma persists in
 * an `@db.Date` column. This closes two otherwise subtle gaps: Prisma rejects a
 * bare `YYYY-MM-DD` DateTime input, and a zoned ISO instant can persist on the
 * adjacent UTC day. The guard compares and the writer stores this SAME Date.
 */
export function normalizePaymentDateForWrite(
  value: PaymentDateInput,
): Date | undefined {
  if (value == null) return undefined;
  const scalar =
    value instanceof Date || typeof value === 'string' ? value : value.set;
  if (scalar == null) return undefined;
  if (
    typeof scalar === 'string' &&
    !/^\d{4}-\d{2}-\d{2}$/.test(scalar) &&
    !/^\d{4}-\d{2}-\d{2}T.+(?:Z|[+-]\d{2}:?\d{2})$/i.test(scalar)
  ) {
    throw new BadRequestException(
      'payment_date must be YYYY-MM-DD or a timezone-qualified ISO date',
    );
  }
  if (typeof scalar === 'string') assertValidCalendarPrefix(scalar);
  const parsed =
    scalar instanceof Date ? new Date(scalar.getTime()) : new Date(scalar);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException('payment_date must be a valid ISO date');
  }
  const day = parsed.toISOString().slice(0, 10);
  if (
    typeof scalar === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(scalar) &&
    day !== scalar
  ) {
    throw new BadRequestException('payment_date must be a valid calendar date');
  }
  return new Date(`${day}T00:00:00.000Z`);
}

function assertValidCalendarPrefix(value: string): void {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) {
    throw new BadRequestException('payment_date must be a valid ISO date');
  }
  const [, year, month, day] = match;
  // Postgres has no year 0; setUTCFullYear would otherwise accept 0000-01-01.
  if (year === '0000') {
    throw new BadRequestException('payment_date must be a valid calendar date');
  }
  const roundTrip = new Date(0);
  // setUTCFullYear, not Date.UTC: Date.UTC maps years 0-99 to 1900-1999.
  roundTrip.setUTCFullYear(Number(year), Number(month) - 1, Number(day)); // justified: ISO calendar components after a strict digit grammar, not money.
  const roundTripDay = roundTrip.toISOString().slice(0, 10);
  if (roundTripDay !== `${year}-${month}-${day}`) {
    throw new BadRequestException('payment_date must be a valid calendar date');
  }
}

/** Prisma-safe `@db.Date` value for a server-observed tenant-local today. */
export async function currentPaymentDateForWrite(
  prisma: PrismaService,
  tenantId: string,
): Promise<Date> {
  const tenantToday = await resolveTenantLocalDate(prisma, tenantId);
  return normalizePaymentDateForWrite(tenantToday)!;
}
