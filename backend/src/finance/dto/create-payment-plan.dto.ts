import { ApiProperty } from '@nestjs/swagger';
import {
  IsUUID,
  IsNumber,
  IsString,
  IsDateString,
  Min,
  MaxLength,
} from 'class-validator';

export class CreatePaymentPlanDto {
  @ApiProperty({ description: 'Student ID' })
  @IsUUID('4')
  studentId!: string;

  @ApiProperty({ description: 'Total amount for the plan', minimum: 0 })
  @IsNumber()
  @Min(0)
  totalAmount!: number;

  @ApiProperty({ description: 'Number of installments', minimum: 1 })
  @IsNumber()
  @Min(1)
  installmentsCount!: number;

  @ApiProperty({
    description: 'Payment frequency (e.g. monthly, weekly, termly)',
  })
  @IsString()
  @MaxLength(50)
  frequency!: string;

  @ApiProperty({ description: 'Start date of the plan' })
  @IsDateString()
  startDate!: string;

  @ApiProperty({ description: 'Currency code (e.g. KES, USD, NGN)' })
  @IsString()
  @MaxLength(10)
  currency!: string;
}
