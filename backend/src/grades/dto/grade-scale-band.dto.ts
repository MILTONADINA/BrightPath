import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Single grade band posted by the setup wizard to POST /grade-scale-settings.
 * tenant_id / school_id present in the body are ignored — tenant comes from JWT.
 */
export class GradeScaleBandDto {
  @ApiProperty({ description: 'Grade label (e.g. A, B+)' })
  @IsString()
  @MaxLength(20)
  grade!: string;

  @ApiProperty({ description: 'Minimum score for this band' })
  @IsNumber()
  @Min(0)
  @Max(100)
  min_score!: number;

  @ApiProperty({ description: 'Maximum score for this band' })
  @IsNumber()
  @Min(0)
  @Max(100)
  max_score!: number;

  @ApiProperty({ description: 'Points awarded for this band' })
  @IsNumber()
  @Min(0)
  @Max(100)
  points!: number;

  @ApiPropertyOptional({ description: 'Description of the band' })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  description?: string;

  @ApiPropertyOptional({ description: 'Whether the band is active' })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}
