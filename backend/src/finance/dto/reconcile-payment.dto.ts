import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';

export class ReconcilePaymentDto {
  @ApiProperty({ description: 'Payment ID to reconcile' })
  @IsUUID('4')
  paymentId!: string;

  @ApiProperty({ description: 'Invoice ID to apply payment to' })
  @IsUUID('4')
  invoiceId!: string;

  @ApiProperty({
    description: 'Amount to reconcile',
    type: String,
    example: '1000.00',
    minimum: 0,
    maximum: 1_000_000_000,
  })
  @IsExactMoney({ min: '0', max: '1000000000' })
  amount!: string;
}
