import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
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
import {
  LocalePolicyIntentDto,
  LocalePolicyListQueryDto,
  LocalePolicyPageMetaDto,
} from './locale-policy-common.dto';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

class LocalePolicySubjectFieldsDto extends LocalePolicyIntentDto {
  @ApiProperty({
    minLength: 1,
    maxLength: 255,
    description: 'Any script; never truncated',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: 50,
    description: "The school's own curriculum version label",
  })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  curriculum_version!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Explicitly selected, admitted curriculum variant',
  })
  @IsUUID('4')
  schema_variant_id!: string;

  @ApiProperty({
    example: '2027-01-01',
    description: 'ISO date in the school calendar (BP-GLOBAL-AC-006)',
  })
  @Matches(ISO_DATE)
  effective_from!: string;
}

/** POST /academic/subject-versions (US-24.2, FR-013). */
export class LocalePolicyCreateSubjectDto extends LocalePolicySubjectFieldsDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Target school (ADR-006 leaf); checked against your scope',
  })
  @IsUUID('4')
  organization_id!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: 50,
    description: 'Unique per school after normalisation',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  code!: string;
}

/** POST /academic/subject-versions/:id/supersede. The code is the subject identity and stays. */
export class LocalePolicySupersedeSubjectDto extends LocalePolicySubjectFieldsDto {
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

/** POST /academic/subject-versions/:id/archive: a status change; references keep resolving. */
export class LocalePolicyArchiveSubjectDto extends LocalePolicyIntentDto {
  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version_no!: number;

  @ApiPropertyOptional({
    example: '2027-06-30',
    description:
      'First school-calendar day the version is no longer in force. Defaults to the school date of this request; must be after the version effective_from.',
  })
  @IsOptional()
  @Matches(ISO_DATE)
  effective_to?: string;
}

export class LocalePolicySubjectListQueryDto extends LocalePolicyListQueryDto {
  @ApiPropertyOptional({
    default: false,
    description: 'Include superseded and archived versions',
  })
  @IsOptional()
  // Only the two words are read as booleans; anything else is left to be refused.
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  include_history?: boolean;
}

export class LocalePolicySubjectDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({
    format: 'uuid',
    description: 'Stable identity across versions',
  })
  subject_key!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
  @ApiProperty() curriculum_version!: string;
  @ApiProperty({ format: 'uuid' }) schema_variant_id!: string;
  @ApiProperty({ enum: ['active', 'superseded', 'archived'] }) status!: string;
  @ApiProperty() version_no!: number;
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  prior_version_id!: string | null;
  @ApiProperty({
    type: String,
    format: 'date',
    example: '2027-01-01',
    description: 'School-calendar date',
  })
  effective_from!: string;
  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  effective_to!: string | null;
}

export class LocalePolicySubjectPageDto {
  @ApiProperty({
    enum: ['LIVE_KEYSET'],
    description:
      'Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim',
  })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [LocalePolicySubjectDto] })
  data!: LocalePolicySubjectDto[];
  @ApiProperty({ type: LocalePolicyPageMetaDto })
  meta!: LocalePolicyPageMetaDto;
}

/** GET /academic/subject-versions/in-force: the page is the school-date view. */
export class LocalePolicySubjectInForcePageDto {
  @ApiProperty({
    enum: ['LIVE_KEYSET'],
    description:
      'Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim',
  })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [LocalePolicySubjectDto] })
  data!: LocalePolicySubjectDto[];
  @ApiProperty({ type: LocalePolicyPageMetaDto })
  meta!: LocalePolicyPageMetaDto;
  @ApiProperty({
    example: '2027-01-02',
    description: 'The school-calendar date the versions were decided on',
  })
  on_date!: string;
}
