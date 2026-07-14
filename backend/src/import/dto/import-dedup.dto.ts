import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/**
 * Deduplication request for a staff row.
 * `externalSystemId` is accepted for forward-compatibility but has no backing
 * column, so matching is by email only.
 */
export class DedupStaffDto {
  @ApiProperty({ description: 'Email (case-insensitive) natural key' })
  @IsString()
  @MaxLength(255)
  email!: string;

  @ApiPropertyOptional({
    description: 'External system id (no backing column — ignored)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  externalSystemId?: string;

  @ApiPropertyOptional({ description: 'Ignored — tenant resolved from JWT' })
  @IsOptional()
  @IsUUID()
  tenantId?: string;
}

/**
 * Deduplication request for a student row. Admission number is the strong key;
 * (fullName + dateOfBirth) is a soft signal that is flagged, never auto-merged.
 */
export class DedupStudentDto {
  @ApiProperty({ description: 'Admission number (natural key)' })
  @IsString()
  @MaxLength(100)
  admissionNumber!: string;

  @ApiPropertyOptional({
    description: 'Full name for soft duplicate detection',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  fullName?: string;

  @ApiPropertyOptional({
    description: 'Date of birth (ISO) for soft detection',
  })
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @ApiPropertyOptional({
    description: 'External system id (no backing column — ignored)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  externalSystemId?: string;

  @ApiPropertyOptional({ description: 'Ignored — tenant resolved from JWT' })
  @IsOptional()
  @IsUUID()
  tenantId?: string;
}

/** Deduplication request for a guardian row (email OR phone match). */
export class DedupGuardianDto {
  @ApiPropertyOptional({ description: 'Email (case-insensitive) natural key' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  email?: string;

  @ApiPropertyOptional({ description: 'Phone (normalized) natural key' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({ description: 'Ignored — tenant resolved from JWT' })
  @IsOptional()
  @IsUUID()
  tenantId?: string;
}
