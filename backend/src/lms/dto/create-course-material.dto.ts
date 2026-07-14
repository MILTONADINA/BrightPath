import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

/** Allowed material_type values (course_materials.material_type VarChar(50)). */
export const MATERIAL_TYPES = [
  'document',
  'video',
  'audio',
  'link',
  'image',
  'other',
] as const;

/** Allowed visibility values (course_materials.visibility VarChar(50)). */
export const MATERIAL_VISIBILITIES = [
  'public',
  'students_only',
  'draft',
] as const;

/**
 * Body for POST /lms/materials.
 *
 * Mirrors the portal's `CourseMaterialRecordInput` (and the wider
 * `uploadCourseMaterial` shape). Server-owned fields — tenant_id,
 * organization_id, uploaded_by, id, created_at, updated_at — are IGNORED even
 * if sent: tenant/organization come from the JWT subject, never the client.
 * Column widths: title VarChar(500); material_type/visibility VarChar(50).
 */
export class CreateCourseMaterialDto {
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MaxLength(500)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ enum: MATERIAL_TYPES })
  @IsString()
  @IsIn(MATERIAL_TYPES)
  material_type!: (typeof MATERIAL_TYPES)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  file_url?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  external_url?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  course_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  subject_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  class_id?: string;

  @ApiPropertyOptional({ enum: MATERIAL_VISIBILITIES })
  @IsOptional()
  @IsString()
  @IsIn(MATERIAL_VISIBILITIES)
  visibility?: (typeof MATERIAL_VISIBILITIES)[number];

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  file_size_bytes?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  duration_seconds?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  display_order?: number;

  /** Accepted for wire compatibility; IGNORED — resolved from the tenant. */
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  /** Accepted for wire compatibility; IGNORED — the uploader is the JWT subject. */
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  uploaded_by?: string;
}
