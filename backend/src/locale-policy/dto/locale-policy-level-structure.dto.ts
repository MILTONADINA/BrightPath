import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  LocalePolicyIntentDto,
  LocalePolicyPageMetaDto,
} from './locale-policy-common.dto';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class LocalePolicyLevelInputDto {
  @ApiProperty({ minLength: 1, maxLength: 20 })
  @IsString()
  @MinLength(1)
  @MaxLength(20)
  code!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: 100,
    description: 'Any script; never truncated',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @ApiProperty({ minimum: 1, maximum: 1000 })
  @IsInt()
  @Min(1)
  @Max(1000)
  ordinal!: number;
}

class LocalePolicyLevelStructureBodyDto extends LocalePolicyIntentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Explicitly selected, admitted schema variant',
  })
  @IsUUID('4')
  schema_variant_id!: string;

  @ApiProperty({
    example: '2027-01-01',
    description: 'ISO date in the school calendar',
  })
  @Matches(ISO_DATE)
  effective_from!: string;

  @ApiProperty({
    type: [LocalePolicyLevelInputDto],
    minItems: 1,
    maxItems: 100,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => LocalePolicyLevelInputDto)
  levels!: LocalePolicyLevelInputDto[];
}

/** POST /academic/level-structures (US-24.1, FR-012). */
export class LocalePolicyCreateLevelStructureDto extends LocalePolicyLevelStructureBodyDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Target school (ADR-006 leaf); checked against your scope',
  })
  @IsUUID('4')
  organization_id!: string;
}

/** POST /academic/level-structures/:id/supersede (US-24.1, FR-012). */
export class LocalePolicySupersedeLevelStructureDto extends LocalePolicyLevelStructureBodyDto {
  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'The version you reviewed (compare-and-set)',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version_no!: number;
}

export class LocalePolicyLevelDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
  @ApiProperty() ordinal!: number;
}

export class LocalePolicyLevelStructureDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ description: 'Server-derived from the school record' })
  institution_type!: string;
  @ApiProperty({ format: 'uuid' }) schema_variant_id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ enum: ['current', 'superseded'] }) status!: string;
  @ApiProperty() effective_from!: string;
  @ApiPropertyOptional({ type: String, nullable: true }) effective_to!:
    string | null;
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  prior_version_id!: string | null;
  @ApiProperty({ type: [LocalePolicyLevelDto] })
  levels!: LocalePolicyLevelDto[];
}

export class LocalePolicyLevelStructurePageDto {
  @ApiProperty({
    enum: ['LIVE_KEYSET'],
    description:
      'Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim',
  })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [LocalePolicyLevelStructureDto] })
  data!: LocalePolicyLevelStructureDto[];
  @ApiProperty({ type: LocalePolicyPageMetaDto })
  meta!: LocalePolicyPageMetaDto;
}

/** GET /academic/level-structures/in-force: the version in force on the school's date. */
export class LocalePolicyLevelStructureInForceDto {
  @ApiProperty({
    example: '2027-01-02',
    description: 'The school-calendar date the version was decided on',
  })
  on_date!: string;
  @ApiPropertyOptional({
    type: LocalePolicyLevelStructureDto,
    nullable: true,
    description: 'Null when no version is in force on that date',
  })
  version!: LocalePolicyLevelStructureDto | null;
}
