import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { CONFIGURED_SESSION_ID_PATTERN } from './attendance-configured-session.dto';

/** Statuses a school may enable. UNMARKED is never a configurable mark. */
export const POLICY_STATUSES = ['PRESENT', 'ABSENT', 'EXCUSED'] as const;

export class PolicySessionDto {
  @ApiProperty({
    pattern: CONFIGURED_SESSION_ID_PATTERN.source,
    example: 'morning',
  })
  @Matches(CONFIGURED_SESSION_ID_PATTERN)
  id!: string;
}

/**
 * School-supplied policy values (LB-07-ATTENDANCE). Nothing here has a default:
 * a session kind, an enabled status and a correction window are each the school's own.
 */
export class AttendancePolicyConfigurationDto {
  @ApiProperty({ type: [PolicySessionDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  // A configured_session_id appears once per version (FR-011); the publish
  // function enforces the same rule for any stored draft.
  @ArrayUnique((s: PolicySessionDto) => s?.id)
  @ValidateNested({ each: true })
  @Type(() => PolicySessionDto)
  sessions!: PolicySessionDto[];

  @ApiProperty({
    enum: POLICY_STATUSES,
    isArray: true,
    maxItems: POLICY_STATUSES.length,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsIn(POLICY_STATUSES, { each: true })
  @ArrayMaxSize(POLICY_STATUSES.length)
  statuses!: (typeof POLICY_STATUSES)[number][];

  @ApiPropertyOptional({
    minimum: 0,
    maximum: 365,
    description: 'Whole days after commit a correction is allowed',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(365)
  correction_window_days?: number;

  @ApiPropertyOptional({
    description:
      'True: a correction of a submitted register waits for a second person',
  })
  @IsOptional()
  @IsBoolean()
  correction_second_person?: boolean;
}

export class CreatePolicyDraftDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same draft',
  })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({ type: AttendancePolicyConfigurationDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AttendancePolicyConfigurationDto)
  configuration?: AttendancePolicyConfigurationDto;
}

export class PublishPolicyDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same published version',
  })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({
    maximum: Number.MAX_SAFE_INTEGER,
    type: Number,
    minimum: 1,
    nullable: true,
    description:
      'Authoritative base version the caller last read (the draft version_no). ' +
      'The transition, operation and contract version are server-derived and never read from the request. ' +
      'Under the current report-only contract entry a missing or stale value is logged, not refused.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  base_version?: number | null;
}

export class PoliciesQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    minimum: 1,
    description: 'Return versions numbered below this one',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  before_version_no?: number;
}

export class AttendancePolicyViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ enum: ['draft', 'published', 'superseded'] }) status!: string;
  @ApiProperty({ type: AttendancePolicyConfigurationDto, nullable: true })
  configuration!: AttendancePolicyConfigurationDto | null;
  @ApiProperty({ format: 'uuid', nullable: true, type: String }) published_by!:
    string | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  published_at!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}
