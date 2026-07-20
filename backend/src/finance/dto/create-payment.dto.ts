import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsNumber,
  IsUUID,
  IsOptional,
  IsDateString,
  IsIn,
  Min,
  Max,
  MaxLength,
} from 'class-validator';
import { PAYMENT_UPDATE_STATUSES } from './update-payment.dto';

export class CreatePaymentDto {
  @ApiProperty({
    description: 'Unique receipt number',
    example: 'RCP-2026-001',
    maxLength: 100,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  receipt_number!: string;

  @ApiProperty({
    description: 'Student UUID',
    example: 'b1c2d3e4-f5a6-7890-abcd-ef1234567890',
  })
  @IsNotEmpty()
  @IsUUID()
  student_id!: string;

  @ApiPropertyOptional({ description: 'Associated invoice UUID' })
  @IsOptional()
  @IsUUID()
  invoice_id?: string;

  @ApiProperty({
    description: 'Payment amount (minimum 1, maximum 10,000,000)',
    example: 5000,
  })
  @IsNotEmpty()
  // Money is stored to 2dp — reject sub-cent precision.
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1, { message: 'Payment amount must be at least 1' })
  @Max(10000000, { message: 'Payment amount cannot exceed 10,000,000' })
  amount!: number;

  @ApiProperty({
    description: 'Payment method',
    example: 'mpesa',
    maxLength: 50,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(50)
  payment_method!: string;

  @ApiPropertyOptional({
    description: 'External payment reference',
    example: 'TXN-123456',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  payment_reference?: string;

  @ApiPropertyOptional({
    description: 'Phone number for mobile payments',
    example: '+254712345678',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone_number?: string;

  @ApiProperty({
    description: 'Date the payment was made',
    example: '2026-03-15',
  })
  @IsNotEmpty()
  @IsDateString()
  payment_date!: string;

  @ApiPropertyOptional({
    description: 'Payment status',
    example: 'completed',
    enum: PAYMENT_UPDATE_STATUSES,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  // R70: constrain to the DB CHECK chk_payments_status set — an out-of-vocab
  // status ('success'/'paid'/'approved') otherwise raises Postgres 23514 → 500.
  @IsIn(PAYMENT_UPDATE_STATUSES)
  status?: string;

  @ApiPropertyOptional({ description: 'Additional notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}
