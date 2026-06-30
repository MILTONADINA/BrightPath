import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

/**
 * Body for PATCH /finance/payment-plans/:planId/installments/:installmentId.
 * Only 'paid' is accepted today — the portal Record-Payment action settles an
 * open installment. Kept as an enum so future transitions can be added without
 * loosening validation.
 */
export class MarkInstallmentPaidDto {
  @ApiProperty({ enum: ['paid'], description: 'Target installment status' })
  @IsIn(['paid'])
  status!: 'paid';
}
