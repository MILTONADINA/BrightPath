import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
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

/** Upper bound of any school's description limit (lms_content_policies CHECK). */
export const MATERIAL_DESCRIPTION_HARD_MAX_CHARS = 10_000;

/**
 * Body for POST /lms/materials.
 *
 * Mirrors the portal's `CourseMaterialRecordInput` (and the wider
 * `uploadCourseMaterial` shape). Server-owned fields — tenant_id,
 * organization_id, uploaded_by, id, created_at, updated_at — are IGNORED even
 * if sent: tenant/organization come from the JWT subject, never the client.
 * Column widths: title VarChar(500); material_type VarChar(50).
 *
 * BPB-LMS-CONTENT: the coarse `visibility` switch is gone (a material is created as
 * a draft; publication is the versioned review/publish/withdraw transition). The
 * category list, description limits and locales are the school's signed content
 * policy (no default), enforced by the service; the DTO carries only hard bounds.
 */
export class CreateCourseMaterialDto {
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  title!: string;

  @ApiPropertyOptional({ maxLength: MATERIAL_DESCRIPTION_HARD_MAX_CHARS })
  @IsOptional()
  @IsString()
  @MaxLength(MATERIAL_DESCRIPTION_HARD_MAX_CHARS)
  description?: string;

  @ApiPropertyOptional({
    description: 'Language of the description (must be an approved locale).',
    example: 'en',
  })
  @IsOptional()
  @IsString()
  @MaxLength(35)
  @Matches(/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/)
  description_locale?: string;

  @ApiProperty({
    description: "A category from the school's approved content policy.",
    maxLength: 100,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  category!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Optional client intent id: a retry with the same id returns the original outcome.',
  })
  @IsOptional()
  @IsUUID()
  intent_id?: string;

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

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  // INV-CONTRACT-007 / INV-VERIFY-013: the destination is BigInt, but this DTO
  // is a JS number; reject integers that cannot be represented exactly before
  // BigInt(dto.file_size_bytes) persists a rounded value.
  @Max(9_007_199_254_740_991)
  file_size_bytes?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  // INV-CONTRACT-007 / INV-VERIFY-013: duration_seconds is int4. The one-year
  // ceiling is well inside the column and makes an overflow a DTO 400.
  @Max(31_536_000)
  duration_seconds?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  // course_materials.display_order is int4; keep ordering input bounded.
  @Max(100_000)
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
