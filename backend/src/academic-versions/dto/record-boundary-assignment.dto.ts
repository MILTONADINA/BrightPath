import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Matches, Max, Min } from 'class-validator';
import { IsCalendarDate } from '../../attendance/dto/is-calendar-date.validator';

const SUBJECT_CODE = /^[A-Za-z0-9_-]{1,32}$/;

/** Assign one staff member to one subject/cohort/period purpose (FR-001). */
export class RecordBoundaryAssignmentPublishDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same version',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Staff member of this school' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Published cohort version of this school',
  })
  @IsUUID()
  cohort_version_id!: string;

  @ApiProperty({ pattern: SUBJECT_CODE.source })
  @Matches(SUBJECT_CODE)
  subject_code!: string;

  @ApiProperty({ example: '2027-01-06' })
  @IsCalendarDate()
  effective_from!: string;

  @ApiPropertyOptional({
    example: '2027-12-03',
    description: 'Last day the assignment holds; omit for open-ended',
  })
  @IsOptional()
  @IsCalendarDate()
  effective_to?: string;
}

/**
 * Supersede one assignment identity: a new cohort version, subject or effective
 * range for the same staff member. Moving the work to another person is a new
 * assignment, never a re-pointed one.
 */
export class RecordBoundaryAssignmentSupersedeDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Version number the editor reviewed',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version_no!: number;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  cohort_version_id!: string;

  @ApiProperty({ pattern: SUBJECT_CODE.source })
  @Matches(SUBJECT_CODE)
  subject_code!: string;

  @ApiProperty({ example: '2027-01-06' })
  @IsCalendarDate()
  effective_from!: string;

  @ApiPropertyOptional({ example: '2027-12-03' })
  @IsOptional()
  @IsCalendarDate()
  effective_to?: string;
}

/** End (remove) an assignment from a day on; prior work stays attributed (FR-001, FR-002). */
export class RecordBoundaryAssignmentEndDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version_no!: number;

  @ApiProperty({
    example: '2027-03-31',
    description: 'Last day the assignment holds',
  })
  @IsCalendarDate()
  effective_to!: string;
}

export class RecordBoundaryAssignmentListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  staff_id?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class RecordBoundaryAssignmentViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) assignment_key!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty({ format: 'uuid' }) cohort_version_id!: string;
  @ApiProperty() subject_code!: string;
  @ApiProperty() effective_from!: string;
  @ApiPropertyOptional({ type: String, nullable: true }) effective_to!:
    string | null;
  @ApiProperty({ enum: ['published', 'superseded'] }) status!: string;
  @ApiProperty() published_at!: string;
}
