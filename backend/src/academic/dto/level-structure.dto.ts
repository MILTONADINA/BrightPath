import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { LEVEL_INSTITUTION_TYPES } from '../academic-level-version.helper';
import { queryInt } from '../../common/dto/query-int.transform';

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class LevelRowDto {
  @ApiProperty({
    description: 'Level code, unique within the structure',
    example: 'P1',
    maxLength: 20,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  code!: string;

  @ApiProperty({
    description: 'Level display name',
    example: 'Primary one',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;
}

export class CreateLevelStructureDto {
  @ApiProperty({
    description: 'Client intent id (ZERO_OR_ONE replay key)',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'The school (ADR-006 leaf) that owns the structure',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    enum: LEVEL_INSTITUTION_TYPES,
    description: 'Closed institution type vocabulary',
  })
  @IsIn(LEVEL_INSTITUTION_TYPES)
  institution_type!: (typeof LEVEL_INSTITUTION_TYPES)[number];

  @ApiProperty({
    description:
      'Date the structure takes effect (YYYY-MM-DD, school calendar)',
    example: '2027-01-15',
  })
  @Matches(ISO_DATE_PATTERN)
  @MaxLength(10)
  effective_from!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Explicitly selected schema variant. Refused (422) until the catalogue admits one.',
  })
  @IsOptional()
  @IsUUID()
  schema_variant_id?: string;

  @ApiProperty({
    type: [LevelRowDto],
    description: 'Levels in order (1 to 100)',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => LevelRowDto)
  levels!: LevelRowDto[];
}

export class SupersedeLevelStructureDto {
  @ApiProperty({
    description: 'Client intent id (ZERO_OR_ONE replay key)',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description:
      'Date the new version takes effect; must be after the version in force',
    example: '2027-06-01',
  })
  @Matches(ISO_DATE_PATTERN)
  @MaxLength(10)
  effective_from!: string;

  @ApiPropertyOptional({
    enum: LEVEL_INSTITUTION_TYPES,
    description: 'Must equal the current institution type',
  })
  @IsOptional()
  @IsIn(LEVEL_INSTITUTION_TYPES)
  institution_type?: (typeof LEVEL_INSTITUTION_TYPES)[number];

  @ApiProperty({
    type: [LevelRowDto],
    description: 'Levels of the new version (1 to 100)',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => LevelRowDto)
  levels!: LevelRowDto[];
}

export class LevelStructureListQueryDto {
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

export class LevelStructureInForceQueryDto {
  @ApiProperty({
    format: 'uuid',
    description: 'The school whose structure is resolved',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Calendar date to resolve (YYYY-MM-DD)',
    example: '2026-11-10',
  })
  @Matches(ISO_DATE_PATTERN)
  @MaxLength(10)
  on!: string;
}
