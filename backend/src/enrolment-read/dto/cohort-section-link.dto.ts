import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Feature 96 FR-013: publish the draft named in the path. */
export class PublishCohortSectionLinkDto {
  @ApiProperty({ format: 'uuid', description: 'Client intent' })
  @IsUUID()
  intent_id!: string;
}

/** Feature 96 FR-013.c: end the published link named in the path. */
export class EndCohortSectionLinkDto extends PublishCohortSectionLinkDto {
  @ApiProperty({ maxLength: 500, description: 'Why the link is ended' })
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
}

/** Feature 96 FR-013: the school is named in the path, never in the body. */
export class DraftCohortSectionLinkDto extends PublishCohortSectionLinkDto {
  @ApiProperty({ format: 'uuid', description: 'Cohort version of the school' })
  @IsUUID()
  cohort_version_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Class section of the school, in the cohort version’s year',
  })
  @IsUUID()
  class_section_id!: string;
}

export class CohortSectionLinkListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Cursor: id of the last item of the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class CohortSectionLinkViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) cohort_version_id!: string;
  @ApiProperty({ format: 'uuid' }) class_section_id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ enum: ['draft', 'published', 'superseded'] }) status!: string;
  @ApiProperty({ format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ format: 'date-time' }) drafted_at!: Date;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  published_by!: string | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  published_at!: Date | null;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  ended_by!: string | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  ended_at!: Date | null;
  @ApiProperty({ nullable: true, type: String, maxLength: 500 })
  end_reason!: string | null;
}

export class CohortSectionLinkPageMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  nextCursor!: string | null;
}

export class CohortSectionLinkListItemDto extends CohortSectionLinkViewDto {
  @ApiProperty({ nullable: true, type: String })
  cohort_name!: string | null;

  @ApiProperty({ nullable: true, type: String })
  class_section_name!: string | null;

  @ApiProperty({ nullable: true, type: String })
  ended_by_name!: string | null;

  @ApiProperty({
    description: 'True for the newest draft of its cohort: the one to publish',
  })
  publishable!: boolean;
}

export class CohortSectionLinkPageDto {
  @ApiProperty({ type: [CohortSectionLinkListItemDto], maxItems: 100 })
  data!: CohortSectionLinkListItemDto[];

  @ApiProperty({ type: CohortSectionLinkPageMetaDto })
  meta!: CohortSectionLinkPageMetaDto;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

/** FR-013.a: which cohort version the drafter is linking. */
export class CohortSectionOptionsQueryDto extends CohortSectionLinkListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  cohort_version_id!: string;
}

export class CohortSectionOptionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ nullable: true, type: String }) class_name!: string | null;
}

export class CohortSectionOptionPageDto {
  @ApiProperty({ type: [CohortSectionOptionDto], maxItems: 100 })
  data!: CohortSectionOptionDto[];

  @ApiProperty({ type: CohortSectionLinkPageMetaDto })
  meta!: CohortSectionLinkPageMetaDto;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
