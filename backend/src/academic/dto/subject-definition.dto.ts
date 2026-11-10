import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { queryInt } from '../../common/dto/query-int.transform';
import { SUBJECT_CATEGORIES, type SubjectCategory } from './subject.dto';

export class CreateSubjectDefinitionDto {
  @ApiProperty({
    description: 'Client intent id (ZERO_OR_ONE replay key)',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'The school (ADR-006 leaf) that owns the subject',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ description: 'Subject name', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiProperty({
    description:
      'Subject code; compared after NFC, trim, whitespace collapse and case folding',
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

  @ApiPropertyOptional({ enum: SUBJECT_CATEGORIES })
  @IsOptional()
  @IsIn(SUBJECT_CATEGORIES)
  category?: SubjectCategory;

  @ApiPropertyOptional({
    description:
      'Curriculum version this definition belongs to (free label, school-chosen)',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  curriculum_version?: string;
}

export class SupersedeSubjectDefinitionDto {
  @ApiProperty({
    description: 'Client intent id (ZERO_OR_ONE replay key)',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Name of the new version', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiProperty({
    description: 'Curriculum version of the new version',
    maxLength: 50,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  curriculum_version!: string;

  @ApiPropertyOptional({
    description: 'Description of the new version',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ enum: SUBJECT_CATEGORIES })
  @IsOptional()
  @IsIn(SUBJECT_CATEGORIES)
  category?: SubjectCategory;
}

export class ArchiveSubjectDefinitionDto {
  @ApiProperty({ description: 'Client intent id', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class AssignSubjectSchoolDto {
  @ApiProperty({ description: 'Client intent id', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'The school that the quarantined subject belongs to',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;
}

export class SubjectQuarantineQueryDto {
  @ApiPropertyOptional({
    description: 'Keyset cursor: id of the last row of the previous page',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  after?: string;

  @ApiPropertyOptional({
    description: 'Page size (1 to 100, default 25)',
    default: 25,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => queryInt(value))
  limit?: number = 25;
}
