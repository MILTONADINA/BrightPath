import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const COURSE_KEY = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/**
 * FR-020 / BP-TERTIARY-COURSE-VERSION-001: one immutable same-leaf course draft
 * version. Reference lists name course keys in the same school; the server
 * refuses unknown, cross-leaf and cyclic references.
 */
export class CreateCourseDraftVersionDto {
  @ApiProperty({ description: 'Idempotency key for this draft intent' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Leaf school owning the course' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ maxLength: 64, example: 'MTH101' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  @Matches(COURSE_KEY)
  course_key!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description:
      'Latest version the author read for this course key in this school (0 when none exists)',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_version!: number;

  @ApiPropertyOptional({
    type: [String],
    description: 'Prerequisite course keys in the same school',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  prerequisites?: string[];

  @ApiPropertyOptional({
    type: [String],
    description: 'Co-requisite course keys in the same school',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  corequisites?: string[];

  @ApiPropertyOptional({
    type: [String],
    description: 'Equivalency course keys in the same school',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  equivalencies?: string[];

  @ApiProperty({
    description:
      'Exact load units keyed by load kind (for example credits, contact_hours); values are integers and carry no default',
    example: { credits: 3, contact_hours: 45 },
  })
  @IsObject()
  load_units!: Record<string, number>;
}
