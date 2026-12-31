import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ATTENDANCE_UNITS } from '../tertiary-attendance-unit-policy.helper';

/** Keyset page size: default 25, at most 100 (features/README.md convention). */
export const TERTIARY_ATTENDANCE_PAGE_DEFAULT = 25;
export const TERTIARY_ATTENDANCE_PAGE_MAX = 100;

class TertiaryAttendancePageQueryDto {
  @ApiProperty({ format: 'uuid', description: 'ADR-006 school leaf' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ description: 'Opaque keyset cursor', maxLength: 2048 })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: TERTIARY_ATTENDANCE_PAGE_MAX,
    default: TERTIARY_ATTENDANCE_PAGE_DEFAULT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class TertiaryAttendanceSessionsQueryDto extends TertiaryAttendancePageQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  offering_id?: string;
}

export class TertiaryAttendanceRosterQueryDto extends TertiaryAttendancePageQueryDto {}

export class TertiaryAttendancePageMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}

/** A session in its current published version only (visiblePublication). */
export class TertiaryAttendanceSessionViewDto {
  @ApiProperty({ format: 'uuid' }) session_id!: string;
  @ApiProperty({ format: 'uuid' }) batch_id!: string;
  @ApiProperty() publication_version!: number;
  @ApiProperty({ format: 'uuid' }) offering_id!: string;
  @ApiProperty({ format: 'uuid' }) period_id!: string;
  @ApiProperty({ format: 'date-time' }) starts_at!: string;
  @ApiProperty({ format: 'date-time' }) ends_at!: string;
  @ApiProperty({ description: 'Derived from the interval; never stored' })
  duration_minutes!: number;
  @ApiProperty() timezone!: string;
  @ApiProperty() calendar_version!: string;
  @ApiProperty({ nullable: true, type: String, format: 'uuid' })
  room_id!: string | null;
  @ApiProperty({ description: 'Lifecycle state from the session policy' })
  state!: string;
}

export class TertiaryAttendanceSessionPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [TertiaryAttendanceSessionViewDto] })
  data!: TertiaryAttendanceSessionViewDto[];
  @ApiProperty({ type: TertiaryAttendancePageMetaDto })
  meta!: TertiaryAttendancePageMetaDto;
}

/**
 * One roster learner with the unit resolution of the exact policy version.
 * A missing rule is pending review; there is no default threshold.
 */
export class TertiaryAttendanceRosterLearnerDto {
  @ApiProperty({ format: 'uuid' }) learner_id!: string;
  @ApiProperty({ enum: ['resolved', 'pending_review'] })
  unit_status!: 'resolved' | 'pending_review';
  @ApiProperty({ nullable: true, enum: ATTENDANCE_UNITS, type: String })
  unit!: string | null;
  @ApiProperty({
    nullable: true,
    type: Number,
    description: 'Null when undefined (no counted sessions)',
  })
  denominator!: number | null;
  @ApiProperty({
    nullable: true,
    type: Number,
    description: 'Fraction 0..1 from the approved policy only',
  })
  threshold!: number | null;
  @ApiProperty({ nullable: true, type: String })
  pending_reason!: string | null;
}

export class TertiaryAttendanceRosterResponseDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ format: 'uuid' }) session_id!: string;
  @ApiProperty() roster_version!: number;
  @ApiProperty({ nullable: true, type: String }) policy_id!: string | null;
  @ApiProperty({ nullable: true, type: Number }) policy_version!: number | null;
  @ApiProperty({ type: [TertiaryAttendanceRosterLearnerDto] })
  learners!: TertiaryAttendanceRosterLearnerDto[];
  @ApiProperty({ type: TertiaryAttendancePageMetaDto })
  meta!: TertiaryAttendancePageMetaDto;
}
