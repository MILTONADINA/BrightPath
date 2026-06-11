import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsNumber,
  IsUUID,
  IsOptional,
  Min,
  Max,
} from 'class-validator';

export class CreateFeeStructureDto {
  @ApiProperty({
    description: 'Fee structure name',
    example: 'Tuition Fee - Term 1',
  })
  @IsNotEmpty()
  @IsString()
  name!: string;

  @ApiProperty({ description: 'Fee category', example: 'tuition' })
  @IsNotEmpty()
  @IsString()
  category!: string;

  @ApiProperty({ description: 'Fee amount', example: 25000 })
  @IsNotEmpty()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: 'amount must be at least 0.01' })
  @Max(10_000_000, { message: 'amount cannot exceed 10,000,000' })
  amount!: number;

  @ApiProperty({
    description: 'Academic year UUID',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsNotEmpty()
  @IsUUID()
  academic_year_id!: string;

  @ApiPropertyOptional({ description: 'Grade level UUID to scope the fee' })
  @IsOptional()
  @IsUUID()
  grade_level_id?: string;

  @ApiPropertyOptional({ description: 'Payment term', example: 'termly' })
  @IsOptional()
  @IsString()
  payment_term?: string;

  @ApiPropertyOptional({ description: 'Fee description' })
  @IsOptional()
  @IsString()
  description?: string;
}
