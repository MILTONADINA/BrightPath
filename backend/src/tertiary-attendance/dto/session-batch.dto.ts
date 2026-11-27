import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

/**
 * Upper bound of one batch. A bound, not a policy value: the real per-profile
 * ceiling is measured evidence for the tertiary profile (open question).
 */
export const TERTIARY_ATTENDANCE_BATCH_MAX_SESSIONS = 100;

/**
 * One course session of a draft batch (FR-004). There is no duration field:
 * duration derives from the interval and is never a second authority, and a
 * client-sent duration is refused by forbidNonWhitelisted.
 */
export class TertiaryAttendanceDraftSessionDto {
  @ApiProperty({
    description: 'Session kind defined by the approved session policy',
    maxLength: 64,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  session_kind!: string;

  @ApiProperty({ format: 'date-time', description: 'Canonical start instant' })
  @IsISO8601({ strict: true })
  starts_at!: string;

  @ApiProperty({ format: 'date-time', description: 'Canonical end instant' })
  @IsISO8601({ strict: true })
  ends_at!: string;

  @ApiProperty({ description: 'IANA school timezone', maxLength: 64 })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  timezone!: string;

  @ApiProperty({ description: 'Academic calendar version', maxLength: 64 })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  calendar_version!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    type: String,
    description:
      'Stable school-scoped room/resource id; a label is never identity',
  })
  @IsOptional()
  @IsUUID()
  room_id?: string | null;

  @ApiProperty({
    format: 'uuid',
    description: 'Stable staff-assignment reference',
  })
  @IsUUID()
  staff_assignment_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Assigned staff member' })
  @IsUUID()
  staff_id!: string;
}

/** Draft one immutable session batch for one offering, period and timetable version. */
export class TertiaryAttendanceSessionBatchDraftDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent bound to the Idempotency-Key',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'ADR-006 school leaf' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  offering_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  period_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Timetable version the batch was drafted from',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  timetable_version!: number;

  @ApiProperty({
    type: [TertiaryAttendanceDraftSessionDto],
    maxItems: TERTIARY_ATTENDANCE_BATCH_MAX_SESSIONS,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(TERTIARY_ATTENDANCE_BATCH_MAX_SESSIONS)
  @ValidateNested({ each: true })
  @Type(() => TertiaryAttendanceDraftSessionDto)
  sessions!: TertiaryAttendanceDraftSessionDto[];
}

/** Publish a drafted batch; the timetable version must still be current. */
export class TertiaryAttendanceSessionBatchPublishDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent bound to the Idempotency-Key',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'ADR-006 school leaf' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Timetable version the publisher reviewed',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  timetable_version!: number;
}

export class TertiaryAttendanceSessionBatchResponseDto {
  @ApiProperty({ format: 'uuid' }) batch_id!: string;
  @ApiProperty({ format: 'uuid' }) offering_id!: string;
  @ApiProperty({ format: 'uuid' }) period_id!: string;
  @ApiProperty() timetable_version!: number;
  @ApiProperty({ enum: ['draft'] }) status!: 'draft';
  @ApiProperty({
    description: 'True when the original committed identity was returned',
  })
  replayed!: boolean;
}

export class TertiaryAttendancePublicationResponseDto {
  @ApiProperty({ format: 'uuid' }) batch_id!: string;
  @ApiProperty({ nullable: true, type: Number, description: 'Null on replay' })
  publication_version!: number | null;
  @ApiProperty({ enum: ['published'] }) status!: 'published';
  @ApiProperty({
    nullable: true,
    type: Number,
    description: 'Prior live version retained as superseded',
  })
  superseded_version!: number | null;
  @ApiProperty() replayed!: boolean;
}
