import { InternalServerErrorException } from '@nestjs/common';
import type { PlatformBillingPeriodDto } from './dto/billing-period-read.dto';
import type { PeriodSnapshot } from './billing-period.types';

export interface StoredPeriod {
  id: string;
  starts_at: Date;
  ends_at: Date;
  snapshot: unknown;
}

const MINOR = /^[0-9]{1,15}$/;
const isMinor = (value: unknown) =>
  typeof value === 'string' && MINOR.test(value);
const isText = (value: unknown) =>
  typeof value === 'string' && value.length > 0;

/** BPR-3: a money fact that is not stored is never shown as zero or defaulted. */
function readable(snapshot: unknown): PeriodSnapshot {
  const s = snapshot as Partial<PeriodSnapshot> | null | undefined;
  if (
    !s ||
    !isText(s.invoiceNumber) ||
    !isMinor(s.amountMinor) ||
    !isText(s.price?.currency) ||
    !isMinor(s.price?.rateMinor) ||
    !isMinor(s.price?.minimumMinor) ||
    !Number.isSafeInteger(s.learners?.count)
  )
    throw new InternalServerErrorException('BILLING_PERIOD_UNREADABLE');
  return s as PeriodSnapshot;
}

export function periodView(
  row: StoredPeriod,
  paidRecordedAt: Date | undefined,
): PlatformBillingPeriodDto {
  const s = readable(row.snapshot);
  return {
    id: row.id,
    invoice_number: s.invoiceNumber,
    practice_only: s.practiceOnly,
    term_no: s.termNo,
    starts_at: row.starts_at.toISOString(),
    ends_at: row.ends_at.toISOString(),
    cadence: s.price.cadence,
    currency: s.price.currency,
    amount_minor: s.amountMinor,
    rate_minor: s.price.rateMinor,
    minimum_minor: s.price.minimumMinor,
    price_version: s.price.version,
    region: s.price.region,
    learner_count: s.learners.count,
    learner_cutoff: s.learners.cutoff,
    learner_counted_at: s.learners.countedAt ?? null,
    calendar_version: s.calendarVersion,
    proration: s.proration
      ? {
          term_starts_at: s.proration.termStartsAt,
          billed_days: s.proration.billedDays,
          term_days: s.proration.termDays,
          term_amount_minor: s.proration.termAmountMinor,
        }
      : null,
    tax_status: s.price.tax.status,
    paid: paidRecordedAt !== undefined,
    paid_recorded_at: paidRecordedAt?.toISOString() ?? null,
  };
}
