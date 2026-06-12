import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsNumber, Min, Max } from 'class-validator';

export class ReconcilePaymentDto {
  @ApiProperty({ description: 'Payment ID to reconcile' })
  @IsUUID('4')
  paymentId!: string;

  @ApiProperty({ description: 'Invoice ID to apply payment to' })
  @IsUUID('4')
  invoiceId!: string;

  @ApiProperty({
    description: 'Amount to reconcile',
    minimum: 0,
    maximum: 1_000_000_000,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1_000_000_000)
  amount!: number;
}
