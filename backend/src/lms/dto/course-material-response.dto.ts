import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MATERIAL_VISIBILITIES } from './create-course-material.dto';

/** Published shape of a course material (INV-STORAGE-006: never the stored key). */
export class CourseMaterialResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  course_id?: string | null;
  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  subject_id?: string | null;
  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  class_id?: string | null;
  @ApiProperty() material_type!: string;
  @ApiProperty() title!: string;
  @ApiPropertyOptional({ nullable: true, type: String })
  description?: string | null;
  @ApiProperty({
    nullable: true,
    type: String,
    description:
      'Always null: download through GET /lms/materials/{id}/download',
  })
  file_url!: null;
  @ApiProperty({ description: 'A stored file exists for this material' })
  has_file!: boolean;
  @ApiPropertyOptional({ nullable: true, type: String })
  external_url?: string | null;
  @ApiPropertyOptional({ nullable: true, type: Number })
  file_size_bytes?: number | null;
  @ApiPropertyOptional({ nullable: true, type: Number })
  duration_seconds?: number | null;
  @ApiProperty({ format: 'uuid' }) uploaded_by!: string;
  @ApiPropertyOptional({ enum: MATERIAL_VISIBILITIES })
  visibility?: (typeof MATERIAL_VISIBILITIES)[number];
  @ApiPropertyOptional({ nullable: true, type: Number })
  display_order?: number | null;
  @ApiProperty({ format: 'date-time' }) created_at!: Date;
  @ApiProperty({ format: 'date-time' }) updated_at!: Date;
}

export class CourseMaterialDetailResponseDto extends CourseMaterialResponseDto {
  @ApiPropertyOptional({
    nullable: true,
    description: 'Course name and code',
    type: 'object',
    properties: { name: { type: 'string' }, code: { type: 'string' } },
  })
  courses?: { name: string; code: string } | null;
}

export class MaterialDownloadUrlResponseDto {
  @ApiProperty({ description: 'Short-lived signed download URL' })
  url!: string;
}

export class MaterialDeletedResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: [true] }) deleted!: true;
}

export class MaterialFileRemovedResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ nullable: true, type: String }) file_url!: null;
}

export class CourseMaterialRemovedResponseDto {
  @ApiProperty({ enum: [true] }) success!: true;
}
