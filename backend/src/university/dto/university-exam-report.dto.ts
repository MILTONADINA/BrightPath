import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import {
  REPORT_KINDS,
  type ReportKind,
} from '../university-exam-report.helper';

/** GET /university/exams/reports/:kind (FR-020): kind is a closed catalogue value. */
export class ExamReportKindParamDto {
  @ApiProperty({ enum: REPORT_KINDS })
  @IsIn(REPORT_KINDS)
  kind!: ReportKind;
}

/** POST /university/exams/report-policies (FR-020). */
export class RecordReportPolicyDto {
  @ApiProperty({
    description:
      'Latest policy version the caller read (0 when none exists); a stale value is refused',
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  @Max(100000)
  expected_version!: number;

  @ApiProperty({
    description: 'Minimum cohort below which a report cell is suppressed',
    minimum: 2,
    maximum: 1000,
  })
  @IsInt()
  @Min(2)
  @Max(1000)
  min_cohort_size!: number;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** GET /university/exams/reports/* query (FR-020); page size at most 100. */
export class ExamReportPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
