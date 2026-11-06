import {
  IsUUID,
  IsString,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsIn,
  IsISO8601,
  Matches,
  MaxLength,
  Min,
  Max,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCalendarDate } from '../../attendance/dto/is-calendar-date.validator';
import { IsReasonableDate } from '../../attendance/dto/is-reasonable-date.validator';

/**
 * Field-whitelisted sync-push payload for `clinic_visits`. tenant_id and
 * attended_by are ALWAYS derived server-side (never trusted from the client) —
 * the mass-assignment guard. Validated with forbidNonWhitelisted in
 * SyncUpsertService.
 */
export class SyncPushClinicVisitDto {
  @ApiProperty({ format: 'uuid', description: 'Client-generated visit UUID' })
  @IsUUID()
  id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(2000)
  complaint!: string;

  @ApiProperty({
    description:
      'Date the visit actually happened (YYYY-MM-DD), captured on-device at ' +
      'creation. It is required so replay never falls through to the database ' +
      'session date, which may differ from the tenant-local calendar day.',
    example: '2026-06-10',
  })
  // clinic_visits.visit_date is @db.Date: a calendar day only. An instant made
  // parseVisitDate build an Invalid Date (a 500 at Prisma instead of a 400).
  // Same sanity window as the attendance day (IsReasonableDate).
  @IsCalendarDate()
  @IsReasonableDate()
  visit_date!: string;

  @ApiPropertyOptional({
    description: 'Time the visit actually happened (HH:mm or HH:mm:ss)',
    example: '14:30',
  })
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, {
    message: 'visit_time must be HH:mm or HH:mm:ss',
  })
  visit_time?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  diagnosis?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  treatment?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  prescription?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(25)
  @Max(45)
  temperature?: number;

  @ApiPropertyOptional({ maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  blood_pressure?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(500)
  weight?: number;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  referred_to?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  return_to_class?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiPropertyOptional({
    enum: ['observation', 'discharged', 'admitted', 'referred'],
    description:
      'Must match the clinic_visits_status_check DB constraint — an invalid ' +
      'value would fail every replay and the offline visit would never sync.',
  })
  @IsOptional()
  @IsIn(['observation', 'discharged', 'admitted', 'referred'])
  status?: string;

  @ApiPropertyOptional({
    description: "Client's last-known server updated_at (ISO8601)",
  })
  @IsOptional()
  @IsISO8601()
  _base_updated_at?: string;
}
