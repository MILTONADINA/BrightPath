import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID } from 'class-validator';
import { IsExactMoney } from '../common/exact-money.decorator';

export class InitiateMpesaPaymentDto {
  @ApiProperty({ format: 'uuid' })
  @IsNotEmpty()
  @IsUUID()
  invoice_id!: string;

  @ApiProperty({ example: '+254712345678' })
  @IsNotEmpty()
  @IsString()
  phone_number!: string;

  @ApiProperty({
    type: String,
    example: '1500',
    minimum: 0.01,
    maximum: 10_000_000,
  })
  @IsNotEmpty()
  @IsExactMoney({ min: '0.01', max: '10000000' })
  amount!: string;
}
