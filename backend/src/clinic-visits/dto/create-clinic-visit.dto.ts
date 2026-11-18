import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsUUID,
  IsOptional,
  IsEnum,
  IsBoolean,
  IsNumber,
  IsDateString,
  MaxLength,
  Matches,
  Min,
  Max,
} from 'class-validator';

/** Visit disposition — mirrors the clinic_visits_status_check DB constraint. */
export enum VisitStatus {
  OBSERVATION = 'observation',
  DISCHARGED = 'discharged',
  ADMITTED = 'admitted',
  REFERRED = 'referred',
}

/**
 * Create a clinic (infirmary) visit. `tenant_id` is intentionally absent — it
 * is derived server-side from the authenticated caller, so a client can never
 * plant a cross-tenant record (the global ValidationPipe runs with
 * forbidNonWhitelisted, so an injected tenant_id would be rejected outright).
 */
export class CreateClinicVisitDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Client-supplied id (offline idempotency). A device mints one UUID, ' +
      'reuses it for the online POST and the offline-replay op, so a write ' +
      'the server committed but whose response was lost dedupes on replay ' +
      'instead of inserting a second medical record.',
  })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty({
    description:
      'Client intent id (FR-011). Binds this create to one effect: a replay with the same intent returns the same visit, and a reused intent for a different write is refused.',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Student UUID', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({
    description: 'Presenting complaint / reason for the visit',
    example: 'Headache and mild fever',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  complaint!: string;

  @ApiPropertyOptional({
    description: 'Visit disposition',
    enum: VisitStatus,
    default: VisitStatus.OBSERVATION,
  })
  @IsEnum(VisitStatus)
  @IsOptional()
  status?: VisitStatus;

  @ApiProperty({
    description:
      'Tenant-local visit date (ISO, YYYY-MM-DD), captured by the client. ' +
      'Required because the database session date cannot represent every tenant timezone.',
    example: '2026-06-04',
  })
  @IsDateString()
  visit_date!: string;

  @ApiPropertyOptional({
    description: 'Visit time (HH:mm or HH:mm:ss). Defaults to now.',
    example: '14:30',
  })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, {
    message: 'visit_time must be HH:mm or HH:mm:ss',
  })
  @IsOptional()
  visit_time?: string;

  @ApiPropertyOptional({ description: 'Clinical diagnosis' })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  diagnosis?: string;

  @ApiPropertyOptional({ description: 'Treatment administered' })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  treatment?: string;

  @ApiPropertyOptional({ description: 'Prescription issued' })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  prescription?: string;

  @ApiPropertyOptional({ description: 'Body temperature (°C)', example: 37.5 })
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(25)
  @Max(45)
  @IsOptional()
  temperature?: number;

  @ApiPropertyOptional({ description: 'Blood pressure', example: '120/80' })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  blood_pressure?: string;

  @ApiPropertyOptional({ description: 'Weight (kg)', example: 42.5 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(500)
  @IsOptional()
  weight?: number;

  @ApiPropertyOptional({
    description: 'Facility/person the student was referred to',
  })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  referred_to?: string;

  @ApiPropertyOptional({ description: 'Whether the student returned to class' })
  @IsBoolean()
  @IsOptional()
  return_to_class?: boolean;

  @ApiPropertyOptional({ description: 'Free-form notes' })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  notes?: string;
}
