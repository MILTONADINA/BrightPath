import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/** Keyset page of the drafter's own assessments (FR-023). */
export class AcademicPublicationDraftAssessmentsQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Last assessment id seen',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class AcademicPublicationDraftAssessmentDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() subject_name!: string;
  @ApiProperty() class_name!: string;
  @ApiProperty({ type: String, nullable: true }) max_value!: string | null;
}

export class AcademicPublicationDraftAssessmentsPageDto {
  @ApiProperty({ type: [AcademicPublicationDraftAssessmentDto] })
  items!: AcademicPublicationDraftAssessmentDto[];

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}
