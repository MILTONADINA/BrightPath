import { InternalServerErrorException } from '@nestjs/common';
import type { PlatformBillingPeriodDto } from './dto/billing-period-read.dto';
import type { PeriodSnapshot } from './billing-period.types';
import { snapshotFromRow } from './billing-columns.helper';

export type StoredPeriod = Record<string, unknown> & {
  id: string;
  starts_at: Date;
  ends_at: Date;
};

const MINOR = /^[0-9]{1,15}$/;
const isMinor = (value: unknown) =>
  (typeof value === 'bigint' || typeof value === 'string') &&
  MINOR.test(String(value));
const isText = (value: unknown) =>
  typeof value === 'string' && value.length > 0;

/** BPR-3: a money fact that is not stored is never shown as zero or defaulted. */
function readable(row: StoredPeriod): PeriodSnapshot {
  if (
    !isText(row.invoice_number) ||
    !isMinor(row.amount_minor) ||
    !isText(row.currency) ||
    !isMinor(row.rate_minor) ||
    !isMinor(row.minimum_minor) ||
    !Number.isSafeInteger(row.learner_count)
  )
    throw new InternalServerErrorException('BILLING_PERIOD_UNREADABLE');
  return snapshotFromRow(row);
}

export function periodView(
  row: StoredPeriod,
  paidRecordedAt: Date | undefined,
): PlatformBillingPeriodDto {
  const s = readable(row);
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
