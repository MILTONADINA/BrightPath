import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import {
  SESSION_STATES,
  type SessionState,
} from '../tertiary-attendance-lifecycle.helper';

/**
 * Correct or cancel a session (FR-005). The transition must be allowed by the
 * approved session policy; the reason is mandatory; prior versions are kept.
 */
export class TertiaryAttendanceSessionCorrectionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent bound to the Idempotency-Key',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'ADR-006 school leaf' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: SESSION_STATES })
  @IsIn(SESSION_STATES)
  to_state!: SessionState;

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;
}

export class TertiaryAttendanceSessionVersionDto {
  @ApiProperty({ format: 'uuid' }) session_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: SESSION_STATES }) state!: SessionState;
  @ApiProperty({ nullable: true, type: Number }) supersedes_version!:
    number | null;
  @ApiProperty({ format: 'uuid' }) changed_by!: string;
  @ApiProperty({ nullable: true, type: String }) reason!: string | null;
  @ApiProperty({ format: 'date-time' }) changed_at!: string;
  @ApiProperty({ description: 'Versions retained in the append-only history' })
  retained_versions!: number;
}
