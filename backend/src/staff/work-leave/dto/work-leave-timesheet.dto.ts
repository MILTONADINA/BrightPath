import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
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

/** FR-010: prepare a timesheet draft from observations (never self-approving). */
export class WorkLeavePrepareTimesheetDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({ example: '2026-03-01' })
  @Matches(DAY)
  period_start!: string;

  @ApiProperty({
    example: '2026-03-31',
    description: 'At most 31 days after period_start',
  })
  @Matches(DAY)
  period_end!: string;
}

/** FR-010: human approval on the current version after explicit review. */
export class WorkLeaveApproveTimesheetDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maximum: 2147483647 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({
    type: [String],
    description:
      'Disputed, unresolved and leave-overlap entries explicitly reviewed',
  })
  @IsArray()
  @ArrayMaxSize(62)
  @IsUUID('all', { each: true })
  reviewed_entry_ids!: string[];

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class WorkLeaveTimesheetEntryDto {
  @ApiProperty({ example: '2026-03-02' })
  @Matches(DAY)
  work_date!: string;

  @ApiProperty({ minimum: 0, maximum: 1440 })
  @IsInt()
  @Min(0)
  @Max(1440)
  minutes!: number;

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  observation_ids!: string[];

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  leave_request_id?: string;
}

/** FR-010: a human correction is a new linked version; observations are kept. */
export class WorkLeaveCorrectTimesheetDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maximum: 2147483647 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ type: [WorkLeaveTimesheetEntryDto] })
  @ValidateNested({ each: true })
  @Type(() => WorkLeaveTimesheetEntryDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(31)
  entries!: WorkLeaveTimesheetEntryDto[];
}

export const PAYROLL_SOURCE_KINDS = ['TIMESHEET', 'LEAVE'] as const;

/** FR-015: admit one approved versioned input into a frozen cohort. */
export class WorkLeavePayrollTimeInputDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  cohort_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({ enum: PAYROLL_SOURCE_KINDS })
  @IsIn(PAYROLL_SOURCE_KINDS)
  source_kind!: (typeof PAYROLL_SOURCE_KINDS)[number];

  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf(
    (o: WorkLeavePayrollTimeInputDto) => o.source_kind === 'TIMESHEET',
  )
  @IsUUID()
  source_timesheet_version_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((o: WorkLeavePayrollTimeInputDto) => o.source_kind === 'LEAVE')
  @IsUUID()
  source_leave_decision_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Existing input this attributable adjustment corrects',
  })
  @IsOptional()
  @IsUUID()
  adjusts_id?: string;
}
