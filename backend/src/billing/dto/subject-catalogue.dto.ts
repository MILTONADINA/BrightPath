import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsISO8601,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class SubjectCatalogueSchoolDto {
  @ApiProperty({ format: 'uuid', description: 'Leaf school (ADR-006).' })
  @IsUUID()
  organization_id!: string;
}

export class DraftSubjectCatalogueDto extends SubjectCatalogueSchoolDto {
  @ApiProperty({ maxLength: 50 })
  @IsString()
  @Length(1, 50)
  @Matches(/\S/)
  subject_code!: string;

  @ApiProperty()
  @IsBoolean()
  is_core!: boolean;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Exactly one of grade_level_id or program_id.',
  })
  @IsOptional()
  @IsUUID()
  grade_level_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  program_id?: string;

  @ApiProperty({ format: 'date', description: 'School calendar date.' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  effective_from!: string;

  @ApiProperty({
    minimum: 0,
    description: 'Published version this draft replaces (0 when none).',
  })
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  base_version!: number;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Length(1, 500)
  @Matches(/\S/)
  reason!: string;
}

export class ListSubjectCatalogueDto extends SubjectCatalogueSchoolDto {
  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'nextCursor from the previous page.' })
  @IsOptional()
  @IsString()
  @Length(1, 2048)
  cursor?: string;

  @ApiPropertyOptional({
    enum: ['grade_level', 'program'],
    description: 'Also answer one page of this picker.',
  })
  @IsOptional()
  @IsIn(['grade_level', 'program'])
  choices?: 'grade_level' | 'program';

  @ApiPropertyOptional({ format: 'uuid', description: 'Last id of the page.' })
  @IsOptional()
  @IsUUID()
  choices_after?: string;
}
