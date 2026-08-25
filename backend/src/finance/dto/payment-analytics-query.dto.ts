import { IsDateString, IsOptional, Matches } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateOnOrAfter } from '../../common/is-date-on-or-after.decorator';

/**
 * Optional reporting window for GET /finance/analytics/payments.
 *
 * The portal's Analytics dashboard has always rendered a date-range picker
 * above this panel and passed the chosen range down, but the endpoint accepted
 * nothing — the hook forwarded two arguments to a zero-argument fetcher and the
 * numbers never moved. A filter that does not filter is worse than no filter:
 * the operator believes they are looking at a quarter and is looking at all
 * time.
 *
 * CALENDAR DAYS, NOT INSTANTS. `invoices.issue_date` and `payments.payment_date`
 * are `@db.Date` — a UTC-midnight calendar day with no time component. The
 * window is therefore expressed as `YYYY-MM-DD` and interpreted in UTC at both
 * ends, INCLUSIVE, so "01 Mar – 31 Mar" contains every invoice issued on the
 * 31st. Sending an instant here would silently drop or add a day depending on
 * the caller's offset.
 */
export class PaymentAnalyticsQueryDto {
  @ApiPropertyOptional({
    description: 'Start of the reporting window (inclusive), YYYY-MM-DD',
    example: '2026-03-01',
  })
  @IsOptional()
  @IsDateString(
    { strict: true, strictSeparator: true },
    { message: 'from must be a valid calendar date' },
  )
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'from must be a calendar date in YYYY-MM-DD form',
  })
  from?: string;

  @ApiPropertyOptional({
    description: 'End of the reporting window (inclusive), YYYY-MM-DD',
    example: '2026-03-31',
  })
  @IsOptional()
  @IsDateString(
    { strict: true, strictSeparator: true },
    { message: 'to must be a valid calendar date' },
  )
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'to must be a calendar date in YYYY-MM-DD form',
  })
  @IsDateOnOrAfter('from', { message: 'to must be on or after from' })
  to?: string;
}
