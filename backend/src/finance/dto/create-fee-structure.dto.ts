import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsNumber,
  IsUUID,
  IsOptional,
  IsBoolean,
  Min,
  Max,
  MaxLength,
} from 'class-validator';

// Swagger previously collapsed this documented billing payload into the
// financial controller's undecorated schema, publishing an empty request body.
export class FinanceCreateFeeStructureDto {
  @ApiProperty({
    description: 'Fee structure name',
    example: 'Tuition Fee - Term 1',
    maxLength: 255,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiProperty({
    description: 'Fee category',
    example: 'tuition',
    maxLength: 50,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(50)
  category!: string;

  @ApiProperty({ description: 'Fee amount', example: 25000 })
  @IsNotEmpty()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: 'amount must be at least 0.01' })
  @Max(10_000_000, { message: 'amount cannot exceed 10,000,000' })
  amount!: number;

  @ApiProperty({
    description: 'Billing frequency (e.g. termly, monthly, annual)',
    example: 'termly',
    maxLength: 50,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(50)
  billing_frequency!: string;

  @ApiPropertyOptional({
    description: 'Whether the fee is mandatory for the scoped students',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  is_mandatory?: boolean;

  @ApiPropertyOptional({
    description:
      'Whether the fee structure is active and can be assigned to students',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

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
  // R55-sib: `payment_term` and `description` are NOT fee_structures columns —
  // they were spread into prisma.create via an `as unknown as Prisma...` cast
  // and would 500. Dropped so the DTO matches the table 1:1.
}
