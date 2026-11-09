import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** One course-material row as published by GET /academic/materials. */
export class CourseMaterialRowResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  course_id?: string | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  class_id?: string | null;

  @ApiProperty()
  material_type!: string;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  file_url?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  external_url?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  visibility?: string | null;

  @ApiPropertyOptional({ type: 'integer', nullable: true })
  display_order?: number | null;
}

export class CourseMaterialPageMetaDto {
  @ApiProperty({ type: 'integer' })
  total!: number;

  @ApiProperty({ type: 'integer' })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}

export class CourseMaterialPageResponseDto {
  @ApiProperty({ type: [CourseMaterialRowResponseDto] })
  data!: CourseMaterialRowResponseDto[];

  @ApiProperty({ type: CourseMaterialPageMetaDto })
  meta!: CourseMaterialPageMetaDto;
}
