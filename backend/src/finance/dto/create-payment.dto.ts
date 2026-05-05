import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsNumber,
  IsUUID,
  IsOptional,
  IsDateString,
  Min,
  Max,
} from 'class-validator';

export class CreatePaymentDto {
  @ApiProperty({
    description: 'Unique receipt number',
    example: 'RCP-2026-001',
  })
  @IsNotEmpty()
  @IsString()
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
  @IsNumber()
  @Min(1, { message: 'Payment amount must be at least 1' })
  @Max(10000000, { message: 'Payment amount cannot exceed 10,000,000' })
  amount!: number;

  @ApiProperty({ description: 'Payment method', example: 'mpesa' })
  @IsNotEmpty()
  @IsString()
  payment_method!: string;

  @ApiPropertyOptional({
    description: 'External payment reference',
    example: 'TXN-123456',
  })
  @IsOptional()
  @IsString()
  payment_reference?: string;

  @ApiPropertyOptional({
    description: 'Phone number for mobile payments',
    example: '+254712345678',
  })
  @IsOptional()
  @IsString()
  phone_number?: string;

  @ApiProperty({
    description: 'Date the payment was made',
    example: '2026-03-15',
  })
  @IsNotEmpty()
  @IsDateString()
  payment_date!: string;

  @ApiPropertyOptional({ description: 'Payment status', example: 'completed' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Additional notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}
