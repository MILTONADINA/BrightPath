import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsInt,
  IsDateString,
  IsNotEmpty,
  IsBoolean,
  MaxLength,
  Min,
  Max,
} from 'class-validator';
import { IsCanonicalCurrencyCode } from '../../common/canonical-currency.decorator';

// ============ ALUMNI ============

export class CreateAlumniDto {
  @ApiProperty({ description: 'Student ID to associate', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Graduation year', example: 2024 })
  @IsInt()
  @Min(1950)
  @Max(2100)
  graduation_year!: number;

  // FR-002 / FR-008: contact values and consent are never staff input. They
  // live in the alumnus-owned contact partition and grant tables.
}

export class UpdateAlumniDto {
  // FR-005: accepted only so the service can answer the typed refusal
  // ALUMNI.AWARD.AUTHORITY_ONLY; a graduation label comes only from the
  // academic authority.
  @ApiPropertyOptional({
    description:
      'Refused with ALUMNI.AWARD.AUTHORITY_ONLY: graduation comes from the academic authority',
    deprecated: true,
  })
  @IsOptional()
  @IsInt()
  @Min(1950)
  @Max(2100)
  graduation_year?: number;

  // FR-005 / FR-006: a degree title is never alumni input. Accepted (bounded)
  // only so the service answers the typed ALUMNI.AWARD.AUTHORITY_ONLY refusal
  // instead of a generic whitelist 400.
  @ApiPropertyOptional({
    description:
      'Refused with ALUMNI.AWARD.AUTHORITY_ONLY: award labels come from the academic authority',
    deprecated: true,
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  degree_obtained?: string;
}

export class ConvertToAlumniDto {
  @ApiProperty({ description: 'Graduation year', example: 2024 })
  @IsInt()
  @Min(1950)
  @Max(2100)
  graduationYear!: number;
}

// ============ EMPLOYMENT ============

export class CreateEmploymentDto {
  @ApiProperty({ description: 'Company name', example: 'Safaricom PLC' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  company_name!: string;

  @ApiPropertyOptional({
    description: 'Job title',
    example: 'Software Engineer',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  job_title?: string;

  @ApiPropertyOptional({
    description: 'Industry',
    example: 'Telecommunications',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  industry?: string;

  @ApiPropertyOptional({ description: 'Employment start date' })
  @IsOptional()
  @IsDateString()
  start_date?: string;

  @ApiPropertyOptional({ description: 'Employment end date' })
  @IsOptional()
  @IsDateString()
  end_date?: string;

  @ApiPropertyOptional({ description: 'Is this current employment' })
  @IsOptional()
  @IsBoolean()
  is_current?: boolean;
}

export class UpdateEmploymentDto {
  @ApiPropertyOptional({ description: 'Company name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  company_name?: string;

  @ApiPropertyOptional({ description: 'Job title' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  job_title?: string;

  @ApiPropertyOptional({ description: 'Industry' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  industry?: string;

  @ApiPropertyOptional({ description: 'Employment start date' })
  @IsOptional()
  @IsDateString()
  start_date?: string;

  @ApiPropertyOptional({ description: 'Employment end date' })
  @IsOptional()
  @IsDateString()
  end_date?: string;

  @ApiPropertyOptional({ description: 'Is this current employment' })
  @IsOptional()
  @IsBoolean()
  is_current?: boolean;
}

// ============ CONTRIBUTIONS ============

export class CreateContributionDto {
  @ApiProperty({
    description: 'Contribution type',
    example: 'financial',
    maxLength: 50,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  contribution_type!: string;

  @ApiProperty({
    description: 'Description of the contribution',
    maxLength: 2000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  description!: string;

  // No `amount`: a typed amount is never received money (FR-005). Money enters
  // only through a finance settlement reference; the global whitelist refuses
  // an `amount` key with 400.

  @ApiPropertyOptional({ description: 'Date of contribution' })
  @IsOptional()
  @IsDateString()
  contribution_date?: string;

  @ApiPropertyOptional({
    description: 'Currency code',
    example: 'KES',
    maxLength: 3,
  })
  @IsOptional()
  @IsCanonicalCurrencyCode()
  currency?: string;

  @ApiPropertyOptional({
    description: 'Purpose of contribution',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  purpose?: string;

  @ApiPropertyOptional({ description: 'Payment method', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  payment_method?: string;
}

// ============ EVENTS ============

export class CreateEventDto {
  @ApiProperty({ description: 'Event name', example: 'Annual Alumni Reunion' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  event_name!: string;

  @ApiProperty({ description: 'Event date' })
  @IsDateString()
  event_date!: string;

  @ApiPropertyOptional({ description: 'Event description' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @ApiPropertyOptional({ description: 'Event location' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional({ description: 'Maximum attendees' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000)
  max_attendees?: number;

  @ApiPropertyOptional({ description: 'Organizer user ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organizer_id?: string;
}

export class UpdateEventDto {
  @ApiPropertyOptional({ description: 'Event name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  event_name?: string;

  @ApiPropertyOptional({ description: 'Event description', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ description: 'Event date' })
  @IsOptional()
  @IsDateString()
  event_date?: string;

  @ApiPropertyOptional({ description: 'Event location' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional({ description: 'Maximum attendees' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000)
  max_attendees?: number;
}

// ============ EVENT REGISTRATIONS ============

export class RegisterForEventDto {
  @ApiProperty({ description: 'Alumni ID to register', format: 'uuid' })
  @IsUUID()
  alumniId!: string;
}
