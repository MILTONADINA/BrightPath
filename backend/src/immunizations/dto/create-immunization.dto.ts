import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsUUID,
  IsOptional,
  IsInt,
  IsDateString,
  MaxLength,
  Min,
  Max,
} from 'class-validator';

/**
 * Record a student immunization. `tenant_id` is derived server-side (never the
 * body — forbidNonWhitelisted), and `verified` starts false (set via the
 * dedicated verify endpoint, not on create).
 */
export class CreateImmunizationDto {
  @ApiProperty({ description: 'Student UUID', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Vaccine name', example: 'Measles (MMR)' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  vaccine_name!: string;

  @ApiPropertyOptional({ description: 'Vaccine code', example: 'MMR' })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  vaccine_code?: string;

  @ApiPropertyOptional({ description: 'Dose number', example: 1 })
  @IsInt()
  @Min(1)
  @Max(20)
  @IsOptional()
  dose_number?: number;

  @ApiProperty({
    description: 'Administration date (YYYY-MM-DD)',
    example: '2026-06-04',
  })
  @IsDateString()
  administration_date!: string;

  @ApiPropertyOptional({ description: 'Next dose due (YYYY-MM-DD)' })
  @IsDateString()
  @IsOptional()
  next_dose_date?: string;

  @ApiPropertyOptional({ description: 'Administered by (name)' })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  administered_by?: string;

  @ApiPropertyOptional({ description: 'Clinic / facility' })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  clinic_facility?: string;

  @ApiPropertyOptional({ description: 'Vaccine batch number' })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  batch_number?: string;

  @ApiPropertyOptional({ description: 'Reported side effects' })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  side_effects?: string;
}
