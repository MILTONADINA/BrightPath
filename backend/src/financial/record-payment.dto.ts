import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { IsPositiveMoney } from './financial-money.decorator';

export class RecordPaymentDto {
  @ApiPropertyOptional({
    description: 'Tenant-scoped invoice UUID; supplies the canonical student',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  invoice_id?: string;

  @ApiProperty({
    minimum: 0.01,
    maximum: 10_000_000,
    example: '100.00',
    type: String,
  })
  @IsNotEmpty()
  @IsPositiveMoney()
  amount!: string;

  @ApiProperty({ maxLength: 50, example: 'mpesa' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(50)
  payment_method!: string;

  @ApiPropertyOptional({
    description: 'Required by the service only when invoice_id is omitted',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  student_id?: string;

  @ApiPropertyOptional({
    description: 'Payment date; defaults to the tenant-local current date',
    example: '2026-08-15',
  })
  @IsOptional()
  @IsDateString()
  payment_date?: string;

  @ApiPropertyOptional({
    description: 'External transaction idempotency reference',
    example: 'TXN-123456',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  transaction_reference?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}
