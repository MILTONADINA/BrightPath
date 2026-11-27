import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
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
}

export class LocalePolicySubjectListQueryDto extends LocalePolicyListQueryDto {
  @ApiPropertyOptional({
    default: false,
    description: 'Include superseded and archived versions',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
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
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true }) prior_version_id!:
    string | null;
}

export class LocalePolicySubjectPageDto {
  @ApiProperty({ type: [LocalePolicySubjectDto] })
  data!: LocalePolicySubjectDto[];
  @ApiProperty({ type: LocalePolicyPageMetaDto })
  meta!: LocalePolicyPageMetaDto;
}
