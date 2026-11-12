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

/** Feature 72 FR-003 / US-72.3 - staff read of minimized participation evidence. */

export const LMS_VIDEO_PARTICIPATION_DEFAULT_LIMIT = 25;
export const LMS_VIDEO_PARTICIPATION_MAX_LIMIT = 100;

export class LmsVideoParticipationQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: LMS_VIDEO_PARTICIPATION_MAX_LIMIT,
    default: LMS_VIDEO_PARTICIPATION_DEFAULT_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  // FR-015 (feature 79): a numeric literal so the DTO inventory proves the
  // page size is <= 100; equals LMS_VIDEO_PARTICIPATION_MAX_LIMIT.
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'School selector, required only when the caller holds roles in more than one school (read by LmsVideoCapabilityGuard).',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiPropertyOptional({
    description: 'Opaque keyset cursor from the previous page (`next_cursor`).',
    maxLength: 512,
  })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  @Matches(/^[A-Za-z0-9_-]+$/)
  after?: string;
}

export class LmsVideoParticipationItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'The participant the join grant was issued to (resolved server-side).',
  })
  participant_user_id!: string;

  @ApiProperty({ enum: ['join', 'leave'] })
  event_kind!: 'join' | 'leave';

  @ApiProperty({ format: 'date-time' })
  occurred_at!: string;

  @ApiProperty({
    enum: ['accepted', 'participant_not_in_roster'],
    description:
      'participant_not_in_roster: the participant had left the lesson audience when the signal was reconciled. A label only; it never marks attendance.',
  })
  correlation_state!: 'accepted' | 'participant_not_in_roster';
}

export class LmsVideoParticipationPageDto {
  @ApiProperty({ type: [LmsVideoParticipationItemDto] })
  items!: LmsVideoParticipationItemDto[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Null on the last page.',
  })
  next_cursor!: string | null;

  @ApiProperty({
    enum: ['none'],
    description: 'Participation evidence never marks attendance (FR-003).',
  })
  attendance_effect!: 'none';
}
