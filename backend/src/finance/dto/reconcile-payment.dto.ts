import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsNumber, Min } from 'class-validator';

export class ReconcilePaymentDto {
  @ApiProperty({ description: 'Payment ID to reconcile' })
  @IsUUID('4')
  paymentId!: string;

  @ApiProperty({ description: 'Invoice ID to apply payment to' })
  @IsUUID('4')
  invoiceId!: string;

  @ApiProperty({ description: 'Amount to reconcile', minimum: 0 })
  @IsNumber()
  @Min(0)
  amount!: number;
}
