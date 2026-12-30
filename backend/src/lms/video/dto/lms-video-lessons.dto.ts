import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * BPB-LMS-VIDEO-PROVIDER FR-002 / US-72.2 wire contract.
 *
 * The client supplies the class/subject anchor and the school-local wall
 * clock only. The audience, the timezone, the calendar version and the
 * teaching-assignment version are server-derived; no field here can carry a
 * join URL, a password or a recording location (FR-005).
 */
export class LmsVideoLessonsScheduleDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client intent id; bound with the Idempotency-Key to the request digest.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'The class (classes.id) the lesson is for.',
  })
  @IsUUID()
  class_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  subject_id!: string;

  @ApiProperty({
    example: '2026-11-20',
    description: 'School-local calendar date.',
  })
  @IsString()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/)
  local_date!: string;

  @ApiProperty({
    example: '09:00',
    description: 'School-local start time (24h).',
  })
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  local_start_time!: string;

  @ApiProperty({
    example: '09:40',
    description: 'School-local end time (24h), same day.',
  })
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  local_end_time!: string;
}

export class LmsVideoLessonsListQueryDto {
  @ApiPropertyOptional({
    description: 'Opaque keyset cursor from meta.nextCursor.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class LmsVideoLessonsJoinDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id for this one join request.',
  })
  @IsUUID()
  intent_id!: string;
}

export const LMS_VIDEO_MEETING_STATES = [
  'creating',
  'ready',
  'unavailable',
] as const;
export type LmsVideoMeetingState = (typeof LMS_VIDEO_MEETING_STATES)[number];

/** A lesson as staff see it. Never a provider id, join material or recording location. */
export class LmsVideoLessonsLessonResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) class_id!: string;
  @ApiProperty({ format: 'uuid' }) subject_id!: string;
  @ApiProperty({ minimum: 1 }) lesson_version!: number;
  @ApiProperty({ enum: ['scheduled', 'superseded', 'cancelled'] })
  status!: string;
  @ApiProperty({ format: 'date-time' }) starts_at!: string;
  @ApiProperty({ format: 'date-time' }) ends_at!: string;
  @ApiProperty({ example: 'Africa/Nairobi' }) school_timezone!: string;
  @ApiProperty({ example: '2026-11-20' }) local_date!: string;
  @ApiProperty({ example: '09:00' }) local_start_time!: string;
  @ApiProperty({ example: '09:40' }) local_end_time!: string;
  @ApiProperty({
    enum: LMS_VIDEO_MEETING_STATES,
    description:
      'creating: the provider room is being created or reconciled - do not schedule again.',
  })
  meeting_state!: LmsVideoMeetingState;
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Current derived audience size; null in list views.',
  })
  audience_size!: number | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class LmsVideoLessonsPageMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty() total!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

export class LmsVideoLessonsPageResponseDto {
  @ApiProperty({ type: [LmsVideoLessonsLessonResponseDto] })
  data!: LmsVideoLessonsLessonResponseDto[];
  @ApiProperty({ type: LmsVideoLessonsPageMetaDto })
  meta!: LmsVideoLessonsPageMetaDto;
}

/** The personal join handoff. Returned once; only its hash is stored. */
export class LmsVideoLessonsJoinHandoffResponseDto {
  @ApiProperty({ format: 'uuid' }) lesson_id!: string;
  @ApiProperty({
    description: 'Opaque, participant-bound, single-use handoff. Not a URL.',
  })
  handoff_token!: string;
  @ApiProperty({ format: 'date-time' }) expires_at!: string;
  @ApiProperty({ enum: [true] }) single_use!: true;
}
