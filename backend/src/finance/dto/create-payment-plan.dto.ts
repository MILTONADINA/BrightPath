import { ApiProperty } from '@nestjs/swagger';
import {
  IsUUID,
  IsNumber,
  IsInt,
  IsString,
  IsDateString,
  Min,
  Max,
  MaxLength,
} from 'class-validator';

export class CreatePaymentPlanDto {
  @ApiProperty({ description: 'Student ID' })
  @IsUUID('4')
  studentId!: string;

  // F-074: cap and constrain decimal places. totalAmount feeds
  // Math.round(totalAmount * 100) installment cents-math; an unbounded or
  // non-finite value (Infinity/NaN) would otherwise be persisted across rows.
  @ApiProperty({
    description: 'Total amount for the plan',
    minimum: 0,
    maximum: 10_000_000,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10_000_000)
  totalAmount!: number;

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

  @ApiProperty({
    description: 'Payment frequency (e.g. monthly, weekly, termly)',
  })
  @IsString()
  @MaxLength(50)
  frequency!: string;

  @ApiProperty({ description: 'Start date of the plan' })
  @IsDateString()
  startDate!: string;

  @ApiProperty({ description: 'Currency code (e.g. KES, USD, NGN)' })
  @IsString()
  @MaxLength(10)
  currency!: string;
}
