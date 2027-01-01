import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/**
 * BPA-ACADEMIC-STRUCTURE US-02.2: the caller's live teaching assignments (definition pickers) and
 * the live holders of one subject/cohort/period (responsible-actor picker). Keyset pages, <= 100.
 */
export class AcademicStructureAssignmentListQueryDto {
  @ApiProperty({ format: 'uuid', description: 'School leaf (ADR-006)' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Opaque keyset cursor (id of the last row)',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class AcademicStructureAssignmentHoldersQueryDto extends AcademicStructureAssignmentListQueryDto {
  @ApiProperty({ format: 'uuid', description: 'Subject (subjects.id)' })
  @IsUUID()
  subject_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Cohort (classes.id)' })
  @IsUUID()
  cohort_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Academic period (terms.id)' })
  @IsUUID()
  period_id!: string;
}

export class AcademicStructureAssignmentPeriodDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class AcademicStructureAssignmentDto {
  @ApiProperty({ format: 'uuid', description: 'class_subjects.id' })
  assignment_id!: string;
  @ApiProperty({ format: 'uuid' }) subject_id!: string;
  @ApiProperty() subject_name!: string;
  @ApiProperty({ format: 'uuid' }) cohort_id!: string;
  @ApiProperty() cohort_name!: string;
  @ApiProperty({
    type: [AcademicStructureAssignmentPeriodDto],
    description: 'Periods of the cohort academic year',
  })
  periods!: AcademicStructureAssignmentPeriodDto[];
}

export class AcademicStructureAssignmentPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [AcademicStructureAssignmentDto] })
  items!: AcademicStructureAssignmentDto[];
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' })
  next_cursor!: string | null;
}

/** One live assignment of the school leaf with the staff member who holds it (administrator picker). */
export class AcademicStructureSchoolAssignmentDto extends AcademicStructureAssignmentDto {
  @ApiPropertyOptional({
    type: Boolean,
    nullable: true,
    description: 'Published core designation for the class, null when none.',
  })
  is_core?: boolean | null;

  @ApiProperty({
    format: 'uuid',
    description:
      'Staff member holding the live assignment (responsible-actor candidate)',
  })
  holder_actor_id!: string;
}

export class AcademicStructureSchoolAssignmentPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [AcademicStructureSchoolAssignmentDto] })
  items!: AcademicStructureSchoolAssignmentDto[];
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' })
  next_cursor!: string | null;
}

export class AcademicStructureAssignmentHolderDto {
  @ApiProperty({ format: 'uuid' }) actor_id!: string;
  @ApiProperty() display_name!: string;
}

export class AcademicStructureAssignmentHolderPageDto {
  @ApiProperty({ type: [AcademicStructureAssignmentHolderDto] })
  items!: AcademicStructureAssignmentHolderDto[];
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' })
  next_cursor!: string | null;
}
