import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Query for GET /academic/materials/by-courses (keyset page over course ids). */
export class CourseMaterialsByCoursesQueryDto {
  @ApiPropertyOptional({
    description: 'Comma-separated list of course UUIDs',
    maxLength: 4000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  courseIds?: string;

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

export class CourseMaterialRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  course_id!: string | null;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  subject_id!: string | null;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  class_id!: string | null;
  @ApiProperty() material_type!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ nullable: true, type: String }) description!: string | null;
  @ApiProperty({ nullable: true, type: String }) file_url!: string | null;
  @ApiProperty({ nullable: true, type: String }) external_url!: string | null;
  @ApiProperty({ nullable: true, type: Number }) file_size_bytes!:
    number | null;
  @ApiProperty({ nullable: true, type: Number })
  duration_seconds!: number | null;
  @ApiProperty({ format: 'uuid' }) uploaded_by!: string;
  @ApiProperty({ nullable: true, type: String }) visibility!: string | null;
  @ApiProperty({ nullable: true, type: Number }) display_order!: number | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: Date;
}

export class CourseMaterialsPageMetaDto {
  @ApiProperty({ description: 'Total rows matching the same filter' })
  total!: number;
  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}

export class CourseMaterialsByCoursesPageDto {
  @ApiProperty({ type: () => [CourseMaterialRowDto] })
  data!: CourseMaterialRowDto[];
  @ApiProperty({ type: () => CourseMaterialsPageMetaDto })
  meta!: CourseMaterialsPageMetaDto;
}

/** Query for GET /academic/materials (keyset page for one class). */
export class CourseMaterialsByClassQueryDto {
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

export class CourseMaterialsByClassPageDto {
  @ApiProperty({ type: () => [CourseMaterialRowDto] })
  data!: CourseMaterialRowDto[];
  @ApiProperty({ type: () => CourseMaterialsPageMetaDto })
  meta!: CourseMaterialsPageMetaDto;
}
