import { ApiProperty } from '@nestjs/swagger';

const FIXED_2 = '^\\d+\\.\\d{2}$';

export const PAYMENT_PLAN_STATUSES = [
  'active',
  'completed',
  'cancelled',
] as const;

export const PAYMENT_INSTALLMENT_STATUSES = [
  'pending',
  'paid',
  'overdue',
] as const;

export class PaymentPlanScheduleItemResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 60 })
  installment_number!: number;

  @ApiProperty({ type: String, format: 'date' })
  due_date!: string;

  @ApiProperty({ type: String, pattern: FIXED_2 })
  amount!: string;

  @ApiProperty({ enum: PAYMENT_INSTALLMENT_STATUSES })
  status!: (typeof PAYMENT_INSTALLMENT_STATUSES)[number];
}

export class PaymentPlanSummaryResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid' })
  student_id!: string;

  @ApiProperty({ type: String, pattern: FIXED_2 })
  total_amount!: string;

  @ApiProperty({ minLength: 3, maxLength: 3 })
  currency!: string;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 60 })
  installments!: number;

  @ApiProperty({ enum: ['monthly', 'weekly', 'termly'] })
  frequency!: string;

  @ApiProperty({ enum: PAYMENT_PLAN_STATUSES })
  status!: (typeof PAYMENT_PLAN_STATUSES)[number];

  @ApiProperty({ type: () => [PaymentPlanScheduleItemResponseDto] })
  payment_schedule!: PaymentPlanScheduleItemResponseDto[];

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}
