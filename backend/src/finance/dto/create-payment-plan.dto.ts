import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsUUID,
  IsInt,
  IsIn,
  IsDateString,
  Min,
  Max,
  Matches,
} from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';
import { IsCanonicalCurrencyCode } from '../../common/canonical-currency.decorator';

const PAYMENT_PLAN_FREQUENCIES = ['monthly', 'weekly', 'termly'] as const;

export class CreatePaymentPlanDto {
  @ApiProperty({ description: 'Student ID' })
  @IsUUID('4')
  studentId!: string;

  /**
   * Invoice this plan pays down, if any.
   *
   * payment_plans.invoice_id has always existed and the settlement path has
   * always had a `if (plan.invoice_id) creditRequired(...)` branch — but no
   * code ever WROTE the column, so that branch was dead and settling an
   * installment recorded a payments row while the invoice balance never moved.
   * Optional because a plan may legitimately be a standalone arrangement not
   * tied to a single invoice.
   */
  @ApiPropertyOptional({
    description:
      'Invoice this plan settles; installments credit it as they are paid',
  })
  @IsOptional()
  @IsUUID('4')
  invoiceId?: string;

  // F-074: cap and constrain decimal places. totalAmount feeds exact bigint
  // installment cents-math; an unbounded value would otherwise be persisted
  // across rows.
  @ApiProperty({
    description: 'Exact decimal total amount for the plan',
    type: String,
    example: '1200.00',
    minimum: 0,
    maximum: 10_000_000,
  })
  @IsExactMoney({ min: '0', max: '10000000' })
  totalAmount!: string;

  // F-019: cap installments at 60 (5 years of monthly) and require an integer.
  // Without these bounds one request could enqueue an unbounded number of
  // payment_installments rows inside a single $transaction.
  @ApiProperty({
    description: 'Number of installments',
    minimum: 1,
    maximum: 60,
  })
  @IsInt()
  @Min(1)
  @Max(60, { message: 'installmentsCount cannot exceed 60' })
  installmentsCount!: number;

  // The service only implements end_date / per-installment due_date arithmetic
  // for these three cadences (payments-plans.service.ts). An unrecognized value
  // (e.g. 'daily', 'quarterly') would pass an unconstrained @IsString and
  // silently produce a degenerate schedule where end_date == start_date and
  // every installment is stamped due on day one. Constrain to the implemented
  // set so an unsupported cadence is rejected with 400 at the boundary.
  @ApiProperty({
    description: 'Payment frequency',
    enum: PAYMENT_PLAN_FREQUENCIES,
  })
  @IsIn(PAYMENT_PLAN_FREQUENCIES)
  frequency!: (typeof PAYMENT_PLAN_FREQUENCIES)[number];

  @ApiProperty({ description: 'Start date of the plan' })
  @IsDateString({ strict: true, strictSeparator: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'startDate must be a YYYY-MM-DD calendar date',
  })
  startDate!: string;

  // payment_plans.currency is an unbounded TEXT column, but the payments row
  // written when an installment is settled stores it in a VARCHAR(3). The old
  // MaxLength(10) therefore let a 4-to-10 character value through, onto the
  // plan, and then into a settlement INSERT that failed with a string-data
  // right-truncation error on every attempt — permanently blocking that plan.
  // Constrain to the ISO 4217 shape here, where the value enters the system.
  // The transform keeps lower-case or padded client input working rather than
  // turning a cosmetic difference into a 400.
  //
  // FR-009 (feature 18): the stored currency is server-owned, taken from the
  // linked invoice. This field is now an optional assertion only: a value that
  // differs from the invoice currency is refused with FINANCE.CURRENCY.MISMATCH
  // and it never sets the stored currency.
  @ApiPropertyOptional({
    description:
      'Optional ISO 4217 assertion; must equal the linked invoice currency',
    example: 'KES',
    nullable: false,
  })
  @IsOptional()
  @IsCanonicalCurrencyCode()
  currency?: string;
}
