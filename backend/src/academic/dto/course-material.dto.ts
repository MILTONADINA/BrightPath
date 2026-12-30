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
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MATERIAL_TYPES } from '../../lms/dto/create-course-material.dto';

/**
 * Multipart form fields arrive as strings, and the global ValidationPipe does
 * not convert implicitly, so booleans and numbers are coerced here. Any other
 * value passes through unchanged and is validated as before.
 */
const toBooleanField = ({ value }: { value: unknown }): unknown =>
  value === 'true' ? true : value === 'false' ? false : value;
const toNumberField = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' && value.trim() !== '' ? Number(value) : value;

/**
 * Body the portal's "Upload material" dialog sends to POST /course-materials.
 * Two forms are accepted: multipart/form-data with a `file` part (the server
 * stores the bytes and mints the Storage key), or JSON with an external_url
 * link. `tenant_id` / `uploaded_by` in the body are IGNORED — both are derived
 * from the caller's JWT in the service.
 * The qualified name prevents Swagger from replacing these category/file_path
 * fields with the LMS route's material_type/file_url contract.
 */
export class AcademicCreateCourseMaterialDto {
  @ApiProperty({ description: 'Material title' })
  @IsString()
  @MaxLength(500)
  title!: string;

  @ApiPropertyOptional({ description: 'Material description', maxLength: 2000 })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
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
    maxLength: 1024,
    description:
      'Deprecated and always refused with 400: Storage keys are server-minted. Send the bytes as the multipart `file` part instead.',
    deprecated: true,
  })
  @IsString()
  @IsOptional()
  @MaxLength(1024)
  file_path?: string;

  @ApiPropertyOptional({
    description: 'External URL (for link materials)',
    maxLength: 2048,
  })
  @IsString()
  @IsOptional()
  @MaxLength(2048)
  external_url?: string;

  @ApiPropertyOptional({ description: 'Original file name', maxLength: 255 })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  file_name?: string;

  @ApiPropertyOptional({ description: 'File MIME type', maxLength: 255 })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  file_type?: string;

  @ApiPropertyOptional({
    description:
      'File size in bytes. Ignored when a multipart `file` is sent: the server measures it.',
  })
  @Transform(toNumberField)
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
  @Transform(toBooleanField)
  @IsBoolean()
  @IsOptional()
  is_published?: boolean;
}
