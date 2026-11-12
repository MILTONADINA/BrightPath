import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsUUID,
  IsOptional,
  IsDateString,
  IsIn,
  MaxLength,
} from 'class-validator';
import { PAYMENT_UPDATE_STATUSES } from './update-payment.dto';
import { PAYMENT_RESPONSE_METHODS } from './payment-response-vocabulary';
import { IsExactMoney } from '../../common/exact-money.decorator';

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
    description: 'Payment amount (minimum 0.01, maximum 10,000,000)',
    example: '5000.00',
    type: String,
  })
  @IsNotEmpty()
  @IsExactMoney({ min: '0.01', max: '10000000' })
  amount!: string;

  @ApiProperty({
    description: 'Payment method',
    example: 'mpesa',
    maxLength: 50,
    enum: PAYMENT_RESPONSE_METHODS,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(50)
  @IsIn(PAYMENT_RESPONSE_METHODS)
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

  @ApiPropertyOptional({ description: 'Additional notes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}
