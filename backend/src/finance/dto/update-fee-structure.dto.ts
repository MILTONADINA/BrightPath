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

  // R55-sib: `category` IS a real fee_structures column the wired portal
  // EditFeeStructureDialog PATCHes — without it declared, forbidNonWhitelisted
  // 400'd every edit. `description`/`currency` were phantom (no such columns) so
  // they are dropped; the DTO now matches the table 1:1.
  @ApiPropertyOptional({ description: 'Fee category', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  category?: string;

  @ApiPropertyOptional({ description: 'Total amount', minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  amount?: number;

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
