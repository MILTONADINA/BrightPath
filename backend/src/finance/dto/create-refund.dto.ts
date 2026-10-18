import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsUUID,
  IsOptional,
  IsIn,
  MinLength,
  MaxLength,
} from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';

export class CreateRefundDto {
  @ApiProperty({
    description: 'UUID of the payment to refund',
    example: 'b1c2d3e4-f5a6-7890-abcd-ef1234567890',
  })
  @IsNotEmpty()
  @IsUUID()
  payment_id!: string;

  @ApiProperty({
    description: 'Refund amount (minimum 0.01, maximum 10,000,000)',
    example: '5000.00',
    type: String,
  })
  @IsNotEmpty()
  @IsExactMoney({ min: '0.01', max: '10000000' })
  amount!: string;

  @ApiProperty({
    description: 'Reason for the refund',
    example: 'Student withdrew from the program',
    minLength: 5,
    maxLength: 500,
  })
  @IsNotEmpty()
  @IsString()
  @MinLength(5, { message: 'Reason must be at least 5 characters' })
  @MaxLength(500, { message: 'Reason cannot exceed 500 characters' })
  reason!: string;

  @ApiPropertyOptional({
    description: 'Refund method',
    example: 'mpesa',
    enum: ['mpesa', 'bank_transfer', 'cash', 'credit_note'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['mpesa', 'bank_transfer', 'cash', 'credit_note'], {
    message:
      'Refund method must be one of: mpesa, bank_transfer, cash, credit_note',
  })
  refund_method?: string;
}
