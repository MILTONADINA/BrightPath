import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { queryInt } from '../../common/dto/query-int.transform';
import { GRADE_REVISION_POLICY } from '../grades-revision-policy';

export const GRADE_REVISION_ACTIONS = ['CORRECT', 'WITHDRAW'] as const;
export type GradeRevisionAction = (typeof GRADE_REVISION_ACTIONS)[number];

export class CreateGradeRevisionDto {
  @ApiProperty({
    enum: GRADE_REVISION_ACTIONS,
    description:
      'CORRECT appends a reasoned new value; WITHDRAW removes the published grade from the current view',
  })
  @IsIn(GRADE_REVISION_ACTIONS)
  action!: GradeRevisionAction;

  @ApiProperty({
    format: 'uuid',
    description:
      'Client idempotency key. A retry with the same key returns the same revision.',
  })
  @IsUUID('4')
  client_key!: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description:
      'The grade updated_at the requester last read. When sent, a changed grade is refused with 409 GRADE.STALE_BASE_VERSION and no revision is recorded; when omitted, no version check is made.',
  })
  @IsOptional()
  @IsDateString()
  base_version?: string;

  @ApiProperty({
    description: 'Mandatory reason for the correction or withdrawal',
    maxLength: GRADE_REVISION_POLICY.reasonMaxLength,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(GRADE_REVISION_POLICY.reasonMaxLength)
  reason!: string;

  @ApiPropertyOptional({ description: 'Corrected marks (CORRECT only)' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  marks_obtained?: number;

  @ApiPropertyOptional({ description: 'Corrected letter grade (CORRECT only)' })
  @IsOptional()
  @IsString()
  @MaxLength(5)
  letter_grade?: string;

  @ApiPropertyOptional({ description: 'Corrected remarks (CORRECT only)' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  remarks?: string;
}

export class DecideGradeRevisionDto {
  @ApiProperty({ enum: ['APPROVE', 'REJECT'] })
  @IsIn(['APPROVE', 'REJECT'])
  decision!: 'APPROVE' | 'REJECT';
}

export class GradeRevisionHistoryQueryDto {
  @ApiPropertyOptional({
    description: 'Rows to return (max 100)',
    type: 'integer',
    default: GRADE_REVISION_POLICY.historyPageDefaultLimit,
    minimum: 1,
    maximum: GRADE_REVISION_POLICY.historyPageMaxLimit,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(GRADE_REVISION_POLICY.historyPageMaxLimit)
  @Transform(({ value }) => queryInt(value))
  limit?: number = GRADE_REVISION_POLICY.historyPageDefaultLimit;
}
