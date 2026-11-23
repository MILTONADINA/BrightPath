import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class LearnerBatchOptionsQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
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
  @ApiProperty({ type: [LearnerBatchAcademicYearOptionDto], maxItems: 100 })
  academic_years!: LearnerBatchAcademicYearOptionDto[];
  @ApiProperty({ type: [LearnerBatchClassSectionOptionDto], maxItems: 100 })
  class_sections!: LearnerBatchClassSectionOptionDto[];
}
