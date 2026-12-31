import { CanonicalUuid } from '../../../common/validation/canonical-uuid';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class LearnerBatchOptionsQueryDto {
  @ApiProperty({ format: 'uuid' })
  @CanonicalUuid()
  @IsUUID()
  organization_id!: string;

  /** Narrows class sections to one period, so a school's history never crowds out its current classes. */
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @CanonicalUuid()
  @IsUUID()
  academic_year_id?: string;

  /** Keyset cursor: the last section id of the previous page (sections ordered by name, id). */
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @CanonicalUuid()
  @IsUUID()
  sections_after?: string;
}

export class LearnerBatchAcademicYearOptionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;
  @ApiProperty()
  name!: string;
  @ApiProperty({ format: 'date' })
  start_date!: string;
  @ApiProperty({ format: 'date' })
  end_date!: string;
  @ApiProperty()
  is_current!: boolean;
}

export class LearnerBatchClassSectionOptionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;
  @ApiProperty()
  name!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  grade_level_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  academic_year_id!: string | null;
  @ApiProperty({ type: Number, nullable: true })
  capacity!: number | null;
}

export class LearnerBatchOptionsDto {
  @ApiProperty({
    enum: ['LIVE_KEYSET'],
    description:
      'Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim',
  })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [LearnerBatchAcademicYearOptionDto], maxItems: 100 })
  academic_years!: LearnerBatchAcademicYearOptionDto[];
  @ApiProperty({ type: [LearnerBatchClassSectionOptionDto], maxItems: 100 })
  class_sections!: LearnerBatchClassSectionOptionDto[];
  /** True when more than 100 rows matched: the list is incomplete, never silently. */
  @ApiProperty()
  academic_years_truncated!: boolean;
  /** Pass as sections_after for the next page; null when no more sections match. */
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  class_sections_next_cursor!: string | null;
}
