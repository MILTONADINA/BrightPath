import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Staff assignment body: one staff member teaching one subject to one cohort
 * version over an effective date range (open-ended when effective_to is absent).
 */
export class AssignmentVersionBodyDto {
  @ApiProperty({
    description: 'Client intent id; a retry with the same id is idempotent',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'School (organization) of the assignment',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ description: 'Staff member assigned', format: 'uuid' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({
    description: 'Published cohort version taught',
    format: 'uuid',
  })
  @IsUUID()
  cohort_version_id!: string;

  @ApiProperty({ description: 'Subject code', maxLength: 32, example: 'MTH' })
  @MinLength(1)
  @MaxLength(32)
  subject_code!: string;

  @ApiProperty({
    description: 'First local day of the assignment (YYYY-MM-DD)',
    example: '2026-01-12',
  })
  @Matches(LOCAL_DATE)
  effective_from!: string;

  @ApiPropertyOptional({
    description: 'Last local day (YYYY-MM-DD); absent = open-ended',
    example: '2026-12-11',
  })
  @IsOptional()
  @Matches(LOCAL_DATE)
  effective_to?: string;
}

/** Paginated assignment history (max 100 per page). */
export class ListAssignmentHistoryQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 100 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 50;
}
