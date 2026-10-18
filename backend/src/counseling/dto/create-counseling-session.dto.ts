import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsEnum,
  IsBoolean,
  IsInt,
  IsDateString,
  MaxLength,
  Matches,
  Min,
  Max,
} from 'class-validator';

/** Session lifecycle — mirrors what the portal's status toggle emits. */
export enum SessionStatus {
  SCHEDULED = 'scheduled',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  NO_SHOW = 'no_show',
}

/**
 * Create a counseling session.
 *
 * Two client shapes converge here. The portal's "Schedule Session" form posts
 * the lean shape `{ student_id, counselor_id, date, type, notes }` (date is a
 * full ISO datetime the service splits into session_date + session_time); the
 * richer API client may post `{ session_date, session_time, session_type,
 * summary, ... }`. Every field except `student_id` is optional and the service
 * normalises the two vocabularies (date↔session_date, type↔session_type,
 * summary↔reason, is_confidential↔confidential).
 *
 * `tenant_id` is intentionally absent — it is derived from the authenticated
 * caller, and the global ValidationPipe (forbidNonWhitelisted) rejects any
 * client-supplied tenant_id outright, so a record can never be cross-planted.
 *
 * The module-qualified name also prevents Swagger from replacing this richer
 * optional scheduling shape with the disciplinary counseling request schema.
 */
export class CounselingCreateSessionDto {
  @ApiProperty({ description: 'Student UUID', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiPropertyOptional({
    type: String,
    description:
      'Assigned counselor (staff) UUID. May be null when unassigned.',
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  counselor_id?: string | null;

  @ApiPropertyOptional({
    description: 'Full ISO datetime; split into session_date + session_time.',
    example: '2026-06-04T14:30:00.000Z',
  })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({
    description: 'Session category (alias of session_type).',
    example: 'academic',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  type?: string;

  @ApiPropertyOptional({
    description: 'Session date (YYYY-MM-DD).',
    example: '2026-06-04',
  })
  @IsOptional()
  @IsDateString()
  session_date?: string;

  @ApiPropertyOptional({
    description: 'Session time (HH:mm or HH:mm:ss).',
    example: '14:30',
  })
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, {
    message: 'session_time must be HH:mm or HH:mm:ss',
  })
  session_time?: string;

  @ApiPropertyOptional({
    description: 'Session category.',
    example: 'behavioral',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  session_type?: string;

  @ApiPropertyOptional({
    description: 'Planned duration in minutes.',
    example: 45,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1440)
  duration_minutes?: number;

  @ApiPropertyOptional({ description: 'Session summary (alias of reason).' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  summary?: string;

  @ApiPropertyOptional({ description: 'Reason / presenting concern.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  reason?: string;

  @ApiPropertyOptional({ description: 'Free-form notes.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;

  @ApiPropertyOptional({ description: 'Counselor recommendations.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  recommendations?: string;

  @ApiPropertyOptional({ description: 'Whether a follow-up is required.' })
  @IsOptional()
  @IsBoolean()
  follow_up_required?: boolean;

  @ApiPropertyOptional({
    description: 'Follow-up date (YYYY-MM-DD).',
    example: '2026-06-18',
  })
  @IsOptional()
  @IsDateString()
  follow_up_date?: string;

  @ApiPropertyOptional({
    description: 'Confidential flag (alias is_confidential). Defaults true.',
  })
  @IsOptional()
  @IsBoolean()
  confidential?: boolean;

  @ApiPropertyOptional({
    description: 'Confidential flag (alias of confidential).',
  })
  @IsOptional()
  @IsBoolean()
  is_confidential?: boolean;

  @ApiPropertyOptional({ description: 'Whether the parent was notified.' })
  @IsOptional()
  @IsBoolean()
  parent_notified?: boolean;

  @ApiPropertyOptional({
    description: 'Session status.',
    enum: SessionStatus,
    default: SessionStatus.SCHEDULED,
  })
  @IsOptional()
  @IsEnum(SessionStatus)
  status?: SessionStatus;
}
