import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import {
  EndOfferingSectionMappingDto,
  MAPPING_PAGE_MAX,
  MappingPageQueryDto,
} from './tertiary-offering-section-mapping.dto';

export class OfferingSchoolQueryDto extends MappingPageQueryDto {
  @ApiProperty({
    format: 'uuid',
    description: 'The acting school; it narrows and never grants',
  })
  @IsUUID()
  organization_id!: string;
}

/** An act by the acting school, once per request id. */
export class OfferingActDto extends EndOfferingSectionMappingDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class DraftCourseOfferingDto extends OfferingActDto {
  @ApiProperty({ format: 'uuid', description: 'A published course (J103)' })
  @IsUUID()
  university_course_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  academic_year_id!: string;

  @ApiProperty({ minimum: 1, maximum: 3 })
  @IsInt()
  @Min(1)
  @Max(3)
  semester!: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'A stored offering that names no university course yet',
  })
  @IsOptional()
  @IsUUID()
  target_offering_id?: string;

  @ApiPropertyOptional({ description: 'Revision of the open draft replaced' })
  @IsOptional()
  @IsInt()
  @Min(1)
  expected_revision?: number;
}

export class PublishCourseOfferingDraftDto extends OfferingActDto {
  @ApiProperty({ description: 'Revision the publisher reviewed' })
  @IsInt()
  @Min(1)
  expected_revision!: number;
}

export class CourseOfferingDraftView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() label!: string;
  @ApiProperty({ enum: ['draft', 'published'] }) state!: string;
  @ApiProperty() revision!: number;
  @ApiProperty() written_by_me!: boolean;
  @ApiProperty({ format: 'uuid' }) university_course_id!: string;
  @ApiProperty({ format: 'uuid' }) academic_year_id!: string;
  @ApiProperty() semester!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  target_offering_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  offering_id!: string | null;
}

export class CourseOfferingDraftPageView {
  @ApiProperty({
    type: [CourseOfferingDraftView],
    maxItems: MAPPING_PAGE_MAX,
  })
  items!: CourseOfferingDraftView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class UnlinkedOfferingChoiceView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() label!: string;
  @ApiProperty({ format: 'uuid' }) academic_year_id!: string;
  @ApiProperty() semester!: number;
}

export class UnlinkedOfferingPageView {
  @ApiProperty({
    type: [UnlinkedOfferingChoiceView],
    maxItems: MAPPING_PAGE_MAX,
  })
  items!: UnlinkedOfferingChoiceView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
