import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SubjectCatalogueDraftResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() subject_code!: string;
  @ApiProperty() is_core!: boolean;
  @ApiProperty() base_version!: number;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' })
  grade_level_id!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' })
  program_id!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  effective_from!: Date | null;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class SubjectCatalogueVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() subject_code!: string;
  @ApiProperty() is_core!: boolean;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' })
  grade_level_id!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' })
  program_id!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  effective_from!: Date | null;
}

export class SubjectCatalogueListItemDto extends SubjectCatalogueDraftResponseDto {
  @ApiProperty({ type: Number, nullable: true })
  published_version!: number | null;

  @ApiProperty({ type: String, nullable: true })
  cohort_name!: string | null;
}

export class SubjectCataloguePageMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

export class SubjectCatalogueChoiceDto {
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
}

export class SubjectCatalogueCohortChoiceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class SubjectCataloguePageDto {
  @ApiPropertyOptional({ type: [SubjectCatalogueCohortChoiceDto] })
  choices?: SubjectCatalogueCohortChoiceDto[];

  @ApiPropertyOptional({ type: String, nullable: true, format: 'uuid' })
  choicesNextCursor?: string | null;

  @ApiProperty({ type: [SubjectCatalogueChoiceDto] })
  subjects!: SubjectCatalogueChoiceDto[];

  @ApiProperty() subjectsOverflow!: boolean;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [SubjectCatalogueListItemDto] })
  data!: SubjectCatalogueListItemDto[];

  @ApiProperty({ type: SubjectCataloguePageMetaDto })
  meta!: SubjectCataloguePageMetaDto;
}
