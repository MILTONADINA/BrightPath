import { ApiProperty } from '@nestjs/swagger';
import {
  PAYMENT_INSTALLMENT_STATUSES,
  PAYMENT_PLAN_STATUSES,
} from './payment-plan-summary-response.dto';

export class PaymentPlanStudentResponseDto {
  @ApiProperty()
  first_name!: string;

  @ApiProperty()
  last_name!: string;

  @ApiProperty()
  admission_number!: string;
}

export class PaymentPlanInstallmentResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, example: '1250.00' })
  amount!: string;

  @ApiProperty({ minLength: 3, maxLength: 3, example: 'KES' })
  currency!: string;

  @ApiProperty({ type: String, format: 'date' })
  due_date!: string;

  @ApiProperty({ enum: PAYMENT_INSTALLMENT_STATUSES })
  status!: string;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  paid_date!: string | null;
}

export class PaymentPlanDetailedResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, example: '5000.00' })
  total_amount!: string;

  @ApiProperty({ minLength: 3, maxLength: 3, example: 'KES' })
  currency!: string;

  @ApiProperty({ enum: PAYMENT_PLAN_STATUSES })
  status!: string;

  @ApiProperty({ type: PaymentPlanStudentResponseDto })
  student!: PaymentPlanStudentResponseDto;

  @ApiProperty({ type: () => [PaymentPlanInstallmentResponseDto] })
  installments!: PaymentPlanInstallmentResponseDto[];
}

export class PaymentPlanDetailedPageMetaDto {
  @ApiProperty({ minimum: 0 })
  total!: number;

  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;

  @ApiProperty({ pattern: '^[a-f0-9]{32}$' })
  generation!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'integer', minimum: 0 },
  })
  statusCounts!: Record<string, number>;
}

export class PaymentPlanDetailedPageResponseDto {
  @ApiProperty({ type: () => [PaymentPlanDetailedResponseDto] })
  data!: PaymentPlanDetailedResponseDto[];

  @ApiProperty({ type: PaymentPlanDetailedPageMetaDto })
  meta!: PaymentPlanDetailedPageMetaDto;
}
