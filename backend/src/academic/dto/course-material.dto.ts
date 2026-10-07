import {
  IsString,
  IsOptional,
  IsUUID,
  IsBoolean,
  IsInt,
  IsIn,
  Min,
  Max,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MATERIAL_TYPES } from '../../lms/dto/create-course-material.dto';

/**
 * Body the portal's "Upload material" dialog sends to POST /course-materials.
 * The bytes go through the canonical upload lifecycle first; this records the
 * metadata row and binds the caller's own usable upload by opaque `file_id`
 * (INV-STORAGE-006) — a storage path or URL is never accepted as evidence.
 * `tenant_id` / `uploaded_by` in the body are IGNORED — both are derived from
 * the caller's JWT in the service.
 * The qualified name prevents Swagger from replacing these category/file_id
 * fields with the LMS route's material_type contract.
 */
export class AcademicCreateCourseMaterialDto {
  @ApiProperty({ description: 'Material title' })
  @IsString()
  @MaxLength(500)
  title!: string;

  @ApiPropertyOptional({ description: 'Material description' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ description: 'Course identifier', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  course_id?: string;

  @ApiPropertyOptional({ description: 'Subject identifier', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  subject_id?: string;

  @ApiPropertyOptional({ description: 'Class identifier', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  class_id?: string;

  @ApiPropertyOptional({
    description: 'Material category / type (e.g. document, video, link)',
  })
  @IsString()
  @IsIn(MATERIAL_TYPES)
  @IsOptional()
  @MaxLength(50)
  category?: (typeof MATERIAL_TYPES)[number];

  @ApiPropertyOptional({
    description:
      "Opaque id of the caller's own confirmed `document` upload " +
      '(POST /files/confirm). It must be usable; FILE.NOT_READY (409) is ' +
      'retryable. Paths and URLs are not accepted.',
    format: 'uuid',
  })
  @IsUUID('4')
  @IsOptional()
  file_id?: string;

  @ApiPropertyOptional({ description: 'External URL (for link materials)' })
  @IsString()
  @IsOptional()
  external_url?: string;

  @ApiPropertyOptional({ description: 'Original file name' })
  @IsString()
  @IsOptional()
  file_name?: string;

  @ApiPropertyOptional({ description: 'File MIME type' })
  @IsString()
  @IsOptional()
  file_type?: string;

  @ApiPropertyOptional({ description: 'File size in bytes' })
  @IsInt()
  @Min(0)
  // INV-CONTRACT-007 / INV-VERIFY-013: this is converted to BigInt for
  // course_materials.file_size_bytes. Bound at JS's exact-integer ceiling so
  // the number cannot be rounded before the conversion reaches the bigint DB.
  @Max(9_007_199_254_740_991)
  @IsOptional()
  file_size?: number;

  @ApiPropertyOptional({
    description: 'Whether the material is published to students',
  })
  @IsBoolean()
  @IsOptional()
  is_published?: boolean;
}
