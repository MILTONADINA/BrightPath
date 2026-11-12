import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  MaxLength,
  IsUUID,
} from 'class-validator';

// subjects.category is a nullable VarChar(50). The portal constrains the UI to
// these three buckets (apps/portal/src/lib/api/subjects.ts), so validate the
// closed set rather than accept arbitrary strings.
export const SUBJECT_CATEGORIES = [
  'core',
  'elective',
  'co-curricular',
] as const;
export type SubjectCategory = (typeof SUBJECT_CATEGORIES)[number];

export class CreateSubjectDto {
  @ApiProperty({
    description: 'Subject name',
    example: 'Mathematics',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  // subjects.code is a NOT-NULL VarChar(50) (unique per tenant). It was modelled
  // @IsOptional but the column has no default, so an omitted code 500'd at the DB
  // instead of returning a clean 400.
  @ApiProperty({
    description: 'Subject code',
    example: 'MATH101',
    maxLength: 50,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code!: string;

  @ApiPropertyOptional({ description: 'Subject description', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Subject category',
    enum: SUBJECT_CATEGORIES,
    example: 'core',
  })
  @IsOptional()
  @IsIn(SUBJECT_CATEGORIES)
  category?: SubjectCategory;

  @ApiPropertyOptional({ description: 'Owning academic department UUID' })
  @IsOptional()
  @IsUUID()
  department_id?: string;

  @ApiPropertyOptional({
    description: 'Whether the subject is active',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class UpdateSubjectDto {
  @ApiPropertyOptional({ description: 'Subject name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ description: 'Subject code', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  code?: string;

  @ApiPropertyOptional({ description: 'Subject description', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Subject category',
    enum: SUBJECT_CATEGORIES,
  })
  @IsOptional()
  @IsIn(SUBJECT_CATEGORIES)
  category?: SubjectCategory;

  @ApiPropertyOptional({ description: 'Owning academic department UUID' })
  @IsOptional()
  @IsUUID()
  department_id?: string;

  @ApiPropertyOptional({ description: 'Whether the subject is active' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
