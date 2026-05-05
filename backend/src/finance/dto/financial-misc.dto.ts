import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsNumber,
  IsUUID,
  IsOptional,
} from 'class-validator';

export class UpdateFeeStructureDto {
  @ApiPropertyOptional({
    description: 'Fee structure name',
    example: 'Tuition Fee - Term 2',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Academic year UUID' })
  @IsOptional()
  @IsUUID()
  academic_year_id?: string;

  @ApiPropertyOptional({ description: 'Grade level UUID' })
  @IsOptional()
  @IsUUID()
  grade_level_id?: string;

  @ApiPropertyOptional({ description: 'Fee amount', example: 30000 })
  @IsOptional()
  @IsNumber()
  amount?: number;

  @ApiPropertyOptional({ description: 'Fee type', example: 'tuition' })
  @IsOptional()
  @IsString()
  fee_type?: string;

  @ApiPropertyOptional({ description: 'Fee description' })
  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateInvoiceDto {
  @ApiPropertyOptional({ description: 'Invoice status', example: 'paid' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Amount paid so far', example: 15000 })
  @IsOptional()
  @IsNumber()
  paid_amount?: number;

  @ApiPropertyOptional({ description: 'Additional notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class InitiateMpesaPaymentDto {
  @ApiProperty({
    description: 'Invoice UUID to pay',
    example: 'c1d2e3f4-a5b6-7890-abcd-ef1234567890',
  })
  @IsNotEmpty()
  @IsUUID()
  invoice_id!: string;

  @ApiProperty({ description: 'M-Pesa phone number', example: '+254712345678' })
  @IsNotEmpty()
  @IsString()
  phone_number!: string;

  @ApiProperty({ description: 'Payment amount', example: 5000 })
  @IsNotEmpty()
  @IsNumber()
  amount!: number;
}
