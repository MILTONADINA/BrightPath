import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

/**
 * BPB-ALUMNI-EVENT-MODEL (feature 46) DTOs. The global ValidationPipe runs
 * with `forbidNonWhitelisted`, so `audience`, `meeting_url`, `paid`,
 * `capacity`, `location` and `guest_count` are refused with 400: none of them
 * is a property here (FR-002..FR-006, FR-010).
 */

/** School-local date (`YYYY-MM-DD`) or date and minute (`YYYY-MM-DDTHH:mm`). */
const LOCAL_VALUE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;
const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class AlumniEventIntentDto {
  @ApiProperty({ format: 'uuid', description: 'Stable operation identity' })
  @IsUUID()
  intent_id!: string;
}

class AlumniEventFieldsDto extends AlumniEventIntentDto {
  @ApiPropertyOptional({ maxLength: 5000 })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({
    example: '2026-12-12T18:00',
    description: 'School-local start; date-only drafts cannot be published',
  })
  @IsOptional()
  @Matches(LOCAL_VALUE)
  local_start?: string;

  @ApiPropertyOptional({ example: '2026-12-12T21:00' })
  @IsOptional()
  @Matches(LOCAL_VALUE)
  local_end?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Validated location reference',
  })
  @IsOptional()
  @IsUUID()
  location_ref_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Registration/capacity policy version',
  })
  @IsOptional()
  @IsUUID()
  policy_version_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Finance obligation reference (no payment flag)',
  })
  @IsOptional()
  @IsUUID()
  fee_obligation_ref?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Provider-session reference; refused while virtual events are off',
  })
  @IsOptional()
  @IsUUID()
  provider_session_ref?: string;
}

export class AlumniEventCreateDto extends AlumniEventFieldsDto {
  @ApiProperty({ format: 'uuid', description: 'Leaf school (ADR-006)' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title!: string;

  @ApiProperty({
    maxLength: 80,
    description: 'Event type is data; it selects no policy',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  event_type!: string;
}

export class AlumniEventUpdateDto extends AlumniEventFieldsDto {
  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'CAS: the current version',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  event_type?: string;
}

export class AlumniEventModelPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor (last id)',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class AlumniEventListQueryDto extends AlumniEventModelPageQueryDto {
  @ApiPropertyOptional({
    example: '2026-12-01',
    description: 'School-local date',
  })
  @IsOptional()
  @Matches(LOCAL_DATE)
  from_local_date?: string;

  @ApiPropertyOptional({
    example: '2026-12-31',
    description: 'School-local date',
  })
  @IsOptional()
  @Matches(LOCAL_DATE)
  to_local_date?: string;
}

export class AlumniEventLocationValidateDto extends AlumniEventIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: ['SCHOOL_VENUE', 'EXTERNAL'] })
  @IsIn(['SCHOOL_VENUE', 'EXTERNAL'])
  kind!: 'SCHOOL_VENUE' | 'EXTERNAL';

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'School venue reference',
  })
  @IsOptional()
  @IsUUID()
  venue_ref?: string;

  @ApiPropertyOptional({
    maxLength: 500,
    description: 'External destination (refused: O-46-1)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  external_ref?: string;
}

class AlumniEventPolicyValuesDto extends AlumniEventIntentDto {
  @ApiProperty({ minimum: 1, maximum: 100000 })
  @IsInt()
  @Min(1)
  @Max(100000)
  capacity!: number;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  window_start!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  window_end!: string;

  @ApiProperty()
  @IsBoolean()
  waitlist_enabled!: boolean;

  @ApiProperty({
    minimum: 0,
    maximum: 10080,
    description: 'Holds are refused until a durable expiry job exists',
  })
  @IsInt()
  @Min(0)
  @Max(10080)
  hold_minutes!: number;
}

export class AlumniEventPolicyCreateDto extends AlumniEventPolicyValuesDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class AlumniEventPolicyVersionDto extends AlumniEventPolicyValuesDto {
  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'CAS: the current version',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;
}

export class AlumniEventGuestDto {
  @ApiProperty({ maxLength: 120, description: 'Minimum identity only' })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  display_name!: string;

  @ApiProperty({ description: 'Minor guests are refused (LB-08)' })
  @IsBoolean()
  adult_attested!: boolean;

  @ApiProperty({ format: 'uuid', description: 'Current consent evidence' })
  @IsUUID()
  consent_ref!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  safeguarding_ref?: string;
}

export class AlumniEventReservationCreateDto extends AlumniEventIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  alumni_id!: string;

  @ApiPropertyOptional({ type: [AlumniEventGuestDto], maxItems: 20 })
  @IsOptional()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => AlumniEventGuestDto)
  guests?: AlumniEventGuestDto[];
}

export class AlumniEventCheckInDto extends AlumniEventIntentDto {
  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Exact published event version',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  event_version!: number;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  reservation_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  guest_id?: string;

  @ApiPropertyOptional({
    maxLength: 120,
    description: 'Opaque device reference',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  device_ref?: string;
}

export class AlumniEventCheckInCorrectionDto extends AlumniEventIntentDto {
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;
}

export class AlumniEventAttendanceDecisionDto extends AlumniEventIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  reservation_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  guest_id?: string;

  @ApiProperty({ enum: ['ATTENDED', 'NO_SHOW'] })
  @IsIn(['ATTENDED', 'NO_SHOW'])
  decision!: 'ATTENDED' | 'NO_SHOW';

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  evidence_check_in_id?: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description: 'CAS: current decision version (0 when none)',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  expected_version!: number;
}

export class AlumniEventAccommodationDto extends AlumniEventIntentDto {
  @ApiProperty({
    maxLength: 200,
    description: 'Minimum operational adjustment',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  operational_adjustment!: string;

  @ApiPropertyOptional({
    maxLength: 2000,
    description: 'Protected basis (restricted partition)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  protected_basis?: string;
}
