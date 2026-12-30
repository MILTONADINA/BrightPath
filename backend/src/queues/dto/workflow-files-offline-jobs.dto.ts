import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

export const SCHEDULE_POLICY_KEY_PATTERN = /^[a-z][a-z0-9-]{1,63}$/;
const LOCAL_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** GET /platform/job-schedules query: keyset page over policy keys (<= 100). */
export class WorkflowJobsScheduleListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Return policy keys after this key' })
  @IsOptional()
  @Matches(SCHEDULE_POLICY_KEY_PATTERN)
  after?: string;
}

/** Path parameter naming a schedule policy. */
export class WorkflowJobsSchedulePolicyParamDto {
  @ApiProperty({ example: 'job-drain' })
  @Matches(SCHEDULE_POLICY_KEY_PATTERN)
  id!: string;
}

/** POST /platform/job-schedules/:id/versions (FR-007, FR-010). */
export class WorkflowJobsCreateScheduleVersionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (idempotency)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    minimum: 0,
    description: 'Current version the change is based on (0 = none)',
  })
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  base_version!: number;

  @ApiProperty({ example: 'Africa/Nairobi', description: 'IANA timezone' })
  @IsString()
  @Length(1, 64)
  timezone!: string;

  @ApiPropertyOptional({ description: 'School calendar reference' })
  @IsOptional()
  @IsString()
  @Length(1, 128)
  calendar_ref?: string;

  @ApiProperty({
    type: [String],
    example: ['06:30'],
    description: 'Local wall times HH:MM',
  })
  @ArrayMinSize(1)
  @ArrayMaxSize(48)
  @ArrayUnique()
  @Matches(LOCAL_TIME_PATTERN, { each: true })
  local_times!: string[];

  @ApiProperty({
    type: [Number],
    description: 'ISO weekdays 1..7; empty = every day',
  })
  @ArrayMaxSize(7)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  weekdays!: number[];

  @ApiProperty({ enum: ['shift_forward', 'skip'] })
  @IsIn(['shift_forward', 'skip'])
  gap_rule!: 'shift_forward' | 'skip';

  @ApiProperty({ enum: ['first', 'second'] })
  @IsIn(['first', 'second'])
  repeated_hour_rule!: 'first' | 'second';

  @ApiProperty({ enum: ['skip_and_record', 'catch_up_one'] })
  @IsIn(['skip_and_record', 'catch_up_one'])
  misfire_rule!: 'skip_and_record' | 'catch_up_one';

  @ApiProperty({ minimum: 0, maximum: 86400 })
  @IsInt()
  @Min(0)
  @Max(86_400)
  misfire_grace_seconds!: number;

  @ApiProperty({ enum: ['forbid', 'allow'] })
  @IsIn(['forbid', 'allow'])
  overlap_rule!: 'forbid' | 'allow';

  @ApiProperty({ minimum: 1, maximum: 10000 })
  @IsInt()
  @Min(1)
  @Max(10_000)
  max_work!: number;

  @ApiProperty({ enum: ['none', 'tenant_share'] })
  @IsIn(['none', 'tenant_share'])
  fairness_rule!: 'none' | 'tenant_share';

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  tenant_share_percent?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 604800 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(604_800)
  starvation_bound_seconds?: number;

  @ApiPropertyOptional({ description: 'Catalogued queue a fire enqueues into' })
  @IsOptional()
  @IsString()
  @Length(1, 32)
  target_queue?: string;

  @ApiPropertyOptional({ description: 'Job name a fire enqueues' })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  target_job_name?: string;

  @ApiProperty()
  @IsBoolean()
  enabled!: boolean;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Effective instant (>= now; default now)',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_at?: string;

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @Length(1, 500)
  reason!: string;
}

/** POST /platform/job-schedules/:id/disable (effect ZERO_OR_ONE). */
export class WorkflowJobsDisableScheduleDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  base_version!: number;

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @Length(1, 500)
  reason!: string;
}

export class WorkflowJobsSchedulePolicyResponseDto {
  @ApiProperty() policy_key!: string;
  @ApiProperty() version!: number;
  @ApiProperty() timezone!: string;
  @ApiPropertyOptional({ type: String, nullable: true }) calendar_ref!:
    string | null;
  @ApiProperty({ type: [String] }) local_times!: string[];
  @ApiProperty({ type: [Number] }) weekdays!: number[];
  @ApiProperty() gap_rule!: string;
  @ApiProperty() repeated_hour_rule!: string;
  @ApiProperty() misfire_rule!: string;
  @ApiProperty() misfire_grace_seconds!: number;
  @ApiProperty() overlap_rule!: string;
  @ApiProperty() max_work!: number;
  @ApiProperty() fairness_rule!: string;
  @ApiPropertyOptional({ nullable: true }) tenant_share_percent!: number | null;
  @ApiPropertyOptional({ nullable: true }) starvation_bound_seconds!:
    number | null;
  @ApiProperty() enabled!: boolean;
  @ApiProperty({ format: 'date-time' }) effective_at!: Date;
  @ApiProperty() reason!: string;
  @ApiPropertyOptional({ nullable: true, format: 'date-time' })
  last_run_at!: Date | null;
  @ApiPropertyOptional({ type: String, nullable: true }) last_run_status!:
    string | null;
}

export class WorkflowJobsSchedulePageDto {
  @ApiProperty({ type: [WorkflowJobsSchedulePolicyResponseDto] })
  items!: WorkflowJobsSchedulePolicyResponseDto[];

  @ApiPropertyOptional({ type: String, nullable: true })
  next_cursor!: string | null;
}
