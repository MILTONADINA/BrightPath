import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CourseOfferingCourseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ minimum: 0 })
  credit_hours!: number;
}

export class CourseOfferingLecturerDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ description: 'Privacy-minimal lecturer display identity' })
  display_name!: string;
}

export class CourseOfferingListItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  academic_year_id!: string;

  @ApiProperty({ minimum: 1, maximum: 3 })
  semester!: number;

  @ApiPropertyOptional({ nullable: true, minimum: 0 })
  max_enrollment!: number | null;

  @ApiProperty({ minimum: 0 })
  current_enrollment!: number;

  @ApiPropertyOptional({ type: String, nullable: true })
  venue!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  schedule_details!: string | null;

  @ApiProperty()
  is_active!: boolean;

  @ApiProperty({ type: CourseOfferingCourseDto })
  course!: CourseOfferingCourseDto;

  @ApiPropertyOptional({ type: CourseOfferingLecturerDto, nullable: true })
  lecturer!: CourseOfferingLecturerDto | null;
}

export class CourseOfferingPageMetaDto {
  @ApiProperty({ minimum: 0 })
  total!: number;

  @ApiProperty({ minimum: 1 })
  page!: number;

  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;
}

export class CourseOfferingSummaryDto {
  @ApiProperty({ minimum: 0 })
  totalOfferings!: number;

  @ApiProperty({ minimum: 0 })
  totalCredits!: number;

  @ApiProperty({ minimum: 0 })
  totalEnrolled!: number;

  @ApiProperty({ minimum: 0 })
  totalCapacity!: number;
}

export class CourseOfferingPageResponseDto {
  @ApiProperty({ type: [CourseOfferingListItemDto] })
  data!: CourseOfferingListItemDto[];

  @ApiProperty({ type: CourseOfferingPageMetaDto })
  meta!: CourseOfferingPageMetaDto;

  @ApiProperty({ type: CourseOfferingSummaryDto })
  summary!: CourseOfferingSummaryDto;
}
