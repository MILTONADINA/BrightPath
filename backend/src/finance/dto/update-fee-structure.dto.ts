import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsNumber,
  IsUUID,
  IsBoolean,
  Min,
  MaxLength,
} from 'class-validator';

export class UpdateFeeStructureDto {
  @ApiPropertyOptional({ description: 'Fee structure name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ description: 'Description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Total amount', minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  amount?: number;

  @ApiPropertyOptional({ description: 'Currency code', maxLength: 10 })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  @ApiPropertyOptional({ description: 'Billing frequency', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  billing_frequency?: string;

  @ApiPropertyOptional({ description: 'Whether the fee is mandatory' })
  @IsOptional()
  @IsBoolean()
  is_mandatory?: boolean;

  @ApiPropertyOptional({ description: 'Academic year ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  academic_year_id?: string;

  @ApiPropertyOptional({ description: 'Grade level ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  grade_level_id?: string;

  @ApiPropertyOptional({ description: 'Whether the structure is active' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
