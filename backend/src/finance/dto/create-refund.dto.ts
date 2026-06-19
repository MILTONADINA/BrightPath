import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsNumber,
  IsUUID,
  IsOptional,
  IsIn,
  Min,
  Max,
  MinLength,
  MaxLength,
} from 'class-validator';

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
    example: 5000,
  })
  @IsNotEmpty()
  // Money is stored to 2dp — reject sub-cent precision.
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: 'Refund amount must be at least 0.01' })
  @Max(10000000, { message: 'Refund amount cannot exceed 10,000,000' })
  amount!: number;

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
