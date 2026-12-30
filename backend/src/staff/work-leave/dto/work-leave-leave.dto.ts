import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { DAY } from './work-leave-terms.dto';

/** Exact decimal days (numeric(6,2)); never floating point. */
export const DAYS = /^\d{1,3}(\.\d{1,2})?$/;
const CODE = /^[A-Z][A-Z0-9_]{0,39}$/;
/** A typed reference, never a URL (no `/`), so no file link reaches the record. */
const EVIDENCE_REF = /^[A-Za-z0-9._:-]{1,120}$/;

export class WorkLeaveLeaveTypeDto {
  @ApiProperty({ example: 'ANNUAL' })
  @Matches(CODE)
  code!: string;

  @ApiProperty({
    example: 'ANNUAL',
    description: 'Category shown to ordinary managers and payroll',
  })
  @Matches(CODE)
  category!: string;

  @ApiProperty({
    example: '21',
    description: 'Maximum accrual per accrual entry (employer-supplied)',
  })
  @Matches(DAYS)
  accrual_days!: string;

  @ApiProperty()
  @IsBoolean()
  half_days_allowed!: boolean;

  @ApiPropertyOptional({
    example: 'HEALTH',
    description: 'Evidence category, if the policy requires evidence',
  })
  @IsOptional()
  @Matches(CODE)
  evidence_category?: string;

  @ApiProperty({ minimum: 0, maximum: 365 })
  @IsInt()
  @Min(0)
  @Max(365)
  notice_days!: number;
}

/** FR-011: the employer's signed leave policy version (no code defaults). */
export class WorkLeavePublishLeavePolicyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ example: '2026-01-01' })
  @Matches(DAY)
  effective_from!: string;

  @ApiProperty({
    maxLength: 200,
    description: 'Reference to the school-signed policy document',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  source_ref!: string;

  @ApiProperty({ type: [WorkLeaveLeaveTypeDto] })
  @ValidateNested({ each: true })
  @Type(() => WorkLeaveLeaveTypeDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  leave_types!: WorkLeaveLeaveTypeDto[];
}

/** FR-011: an accrual entry bounded by the effective policy. */
export class WorkLeaveAccrualDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({ example: 'ANNUAL' })
  @Matches(CODE)
  leave_type_code!: string;

  @ApiProperty({ example: '1.75' })
  @Matches(DAYS)
  days!: string;
}

export class WorkLeaveEvidenceDto {
  @ApiProperty({ example: 'BEREAVEMENT' })
  @Matches(CODE)
  category!: string;

  @ApiProperty({
    example: 'HR-PAPER-2026-0042',
    description: 'Typed reference or paper record id; files are disabled',
  })
  @Matches(EVIDENCE_REF)
  evidence_ref!: string;
}

/** FR-011/012: self-service request; days are derived server-side. */
export class WorkLeaveCreateLeaveRequestDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ example: 'ANNUAL' })
  @Matches(CODE)
  leave_type_code!: string;

  @ApiProperty({ example: '2026-04-06' })
  @Matches(DAY)
  start_date!: string;

  @ApiProperty({ example: '2026-04-08' })
  @Matches(DAY)
  end_date!: string;

  @ApiPropertyOptional({
    description:
      'Half day; only when start_date = end_date and the policy allows',
  })
  @IsOptional()
  @IsBoolean()
  half_day?: boolean;

  @ApiPropertyOptional({
    maxLength: 500,
    description: 'Visible to the requester and the decider only',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @ApiPropertyOptional({ type: WorkLeaveEvidenceDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => WorkLeaveEvidenceDto)
  evidence?: WorkLeaveEvidenceDto;
}

export const LEAVE_OUTCOMES = [
  'APPROVED',
  'PARTLY_APPROVED',
  'REJECTED',
] as const;

/** FR-011/012: the one decision operation (replaces separate reject/deny). */
export class WorkLeaveDecisionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maximum: 2147483647 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({ enum: LEAVE_OUTCOMES })
  @IsIn(LEAVE_OUTCOMES)
  outcome!: (typeof LEAVE_OUTCOMES)[number];

  @ApiPropertyOptional({
    example: '1.5',
    description: 'Required for PARTLY_APPROVED',
  })
  @ValidateIf((o: WorkLeaveDecisionDto) => o.outcome === 'PARTLY_APPROVED')
  @Matches(DAYS)
  approved_days?: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;
}

export class WorkLeaveVersionedIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maximum: 2147483647 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;
}

export class WorkLeaveLeaveAppealDto extends WorkLeaveVersionedIntentDto {
  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  grounds!: string;
}

export const LEAVE_LIST_SCOPES = ['self', 'managed'] as const;

export class WorkLeaveLeaveListQueryDto {
  @ApiProperty({ enum: LEAVE_LIST_SCOPES })
  @IsIn(LEAVE_LIST_SCOPES)
  scope!: (typeof LEAVE_LIST_SCOPES)[number];

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Opaque keyset cursor from the previous page',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  cursor?: string;
}

/** FR-012: minimum-identity record kept during an outage. */
export class WorkLeaveEmergencyRecordDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({ example: '2026-04-06' })
  @Matches(DAY)
  start_date!: string;

  @ApiProperty({ example: '2026-04-07' })
  @Matches(DAY)
  end_date!: string;
}

export class WorkLeaveReconcileEmergencyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  leave_request_id!: string;
}
