import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsInt,
  IsNumber,
  IsDateString,
  IsNotEmpty,
  IsBoolean,
  MaxLength,
} from 'class-validator';

// ============ ALUMNI ============

export class CreateAlumniDto {
  @ApiProperty({ description: 'Student ID to associate', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Graduation year', example: 2024 })
  @IsInt()
  graduation_year!: number;

  @ApiPropertyOptional({ description: 'Current email address' })
  @IsOptional()
  @IsString()
  current_email?: string;

  @ApiPropertyOptional({ description: 'Current phone number' })
  @IsOptional()
  @IsString()
  current_phone?: string;

  @ApiPropertyOptional({ description: 'Whether alumnus is contactable' })
  @IsOptional()
  @IsBoolean()
  is_contactable?: boolean;
}

export class UpdateAlumniDto {
  @ApiPropertyOptional({ description: 'Current email' })
  @IsOptional()
  @IsString()
  current_email?: string;

  @ApiPropertyOptional({ description: 'Current phone' })
  @IsOptional()
  @IsString()
  current_phone?: string;

  @ApiPropertyOptional({ description: 'Graduation year' })
  @IsOptional()
  @IsInt()
  graduation_year?: number;

  @ApiPropertyOptional({ description: 'Whether alumnus is contactable' })
  @IsOptional()
  @IsBoolean()
  is_contactable?: boolean;
}

export class ConvertToAlumniDto {
  @ApiProperty({ description: 'Graduation year', example: 2024 })
  @IsInt()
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
  job_title?: string;

  @ApiPropertyOptional({
    description: 'Industry',
    example: 'Telecommunications',
  })
  @IsOptional()
  @IsString()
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
  company_name?: string;

  @ApiPropertyOptional({ description: 'Job title' })
  @IsOptional()
  @IsString()
  job_title?: string;

  @ApiPropertyOptional({ description: 'Industry' })
  @IsOptional()
  @IsString()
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
  @ApiProperty({ description: 'Contribution type', example: 'financial' })
  @IsString()
  @IsNotEmpty()
  contribution_type!: string;

  @ApiProperty({ description: 'Description of the contribution' })
  @IsString()
  @IsNotEmpty()
  description!: string;

  @ApiPropertyOptional({ description: 'Amount', example: 50000 })
  @IsOptional()
  @IsNumber()
  amount?: number;

  @ApiPropertyOptional({ description: 'Date of contribution' })
  @IsOptional()
  @IsDateString()
  contribution_date?: string;

  @ApiPropertyOptional({ description: 'Currency code', example: 'KES' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional({ description: 'Purpose of contribution' })
  @IsOptional()
  @IsString()
  purpose?: string;

  @ApiPropertyOptional({ description: 'Payment method' })
  @IsOptional()
  @IsString()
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
  description?: string;

  @ApiPropertyOptional({ description: 'Event location' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'Maximum attendees' })
  @IsOptional()
  @IsInt()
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

  @ApiPropertyOptional({ description: 'Event description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Event date' })
  @IsOptional()
  @IsDateString()
  event_date?: string;

  @ApiPropertyOptional({ description: 'Event location' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'Maximum attendees' })
  @IsOptional()
  @IsInt()
  max_attendees?: number;
}

// ============ EVENT REGISTRATIONS ============

export class RegisterForEventDto {
  @ApiProperty({ description: 'Alumni ID to register', format: 'uuid' })
  @IsUUID()
  alumniId!: string;
}
