import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  CourseMaterialRowDto,
  CourseMaterialsPageMetaDto,
} from '../../academic/dto/course-materials-by-courses.dto';

/** Query for GET /lms/materials/detailed (keyset page). */
export class LmsMaterialsDetailedQueryDto {
  @ApiPropertyOptional({ description: 'Class section UUID', maxLength: 64 })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  classId?: string;

  @ApiPropertyOptional({ default: 100, minimum: 1, maximum: 100 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 100;

  @ApiPropertyOptional({
    description: 'Opaque cursor from the previous page meta.nextCursor',
    maxLength: 2048,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;
}

export class LmsMaterialCourseRefDto {
  @ApiProperty() name!: string;
  @ApiProperty() code!: string;
}

export class LmsMaterialDetailedRowDto extends CourseMaterialRowDto {
  @ApiProperty({ type: () => LmsMaterialCourseRefDto, nullable: true })
  @Type(() => LmsMaterialCourseRefDto)
  courses!: LmsMaterialCourseRefDto | null;

  @ApiProperty({ nullable: true, type: String })
  category!: string | null;

  @ApiProperty({ enum: ['draft', 'reviewed', 'published', 'withdrawn'] })
  publication_state!: string;

  @ApiProperty({
    enum: ['available', 'unavailable', 'none'],
    description:
      'unavailable: the approved destination failed its check; the approved alternative is offered.',
  })
  external_resource_state!: string;

  @ApiProperty({ nullable: true, type: String })
  alternative_url!: string | null;
}

export class LmsMaterialsDetailedPageDto {
  @ApiProperty({ type: () => [LmsMaterialDetailedRowDto] })
  data!: LmsMaterialDetailedRowDto[];
  @ApiProperty({ type: () => CourseMaterialsPageMetaDto })
  meta!: CourseMaterialsPageMetaDto;
}
