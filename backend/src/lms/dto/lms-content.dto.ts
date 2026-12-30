import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/** GET /lms/content/policy query: the school whose signed policy is read. */
export class LmsContentPolicyQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

/**
 * POST /lms/content/policy body: sign the next version of a school's content
 * policy (FR-006, LB-07). Compare-and-set on base_version (0 = no policy yet);
 * a retry with the same intent_id returns the original version.
 */
export class LmsContentPolicySignDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    minimum: 0,
    description:
      'Policy version the caller last saw (0 when the school has none). A stale value answers 409.',
  })
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  base_version!: number;

  @ApiProperty({
    format: 'uuid',
    description:
      'Client intent id: a retry with the same id returns the original outcome.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    type: String,
    isArray: true,
    minItems: 1,
    maxItems: 50,
    description: 'Closed list of approved material categories (inert text).',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(64, { each: true })
  categories!: string[];

  @ApiProperty({
    type: String,
    isArray: true,
    minItems: 1,
    maxItems: 20,
    description:
      'Approved description language tags (BCP 47, e.g. en, sw, fr-CM).',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MinLength(2, { each: true })
  @MaxLength(16, { each: true })
  locales!: string[];

  @ApiProperty({ minimum: 0, maximum: 10000 })
  @IsInt()
  @Min(0)
  @Max(10000)
  description_min_chars!: number;

  @ApiProperty({ minimum: 1, maximum: 10000 })
  @IsInt()
  @Min(1)
  @Max(10000)
  description_max_chars!: number;

  @ApiProperty({
    description: 'Whether a reviewer other than the author must review drafts.',
  })
  @IsBoolean()
  review_separation_required!: boolean;
}

/** One signed, immutable content-policy version. */
export class LmsContentPolicyViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty()
  version_no!: number;

  @ApiProperty({ type: String, isArray: true })
  categories!: string[];

  @ApiProperty({ type: String, isArray: true })
  locales!: string[];

  @ApiProperty()
  description_min_chars!: number;

  @ApiProperty()
  description_max_chars!: number;

  @ApiProperty()
  review_separation_required!: boolean;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;
}

/** The source kind(s) one material type may carry (FR-008). */
export class LmsContentSourceRuleDto {
  @ApiProperty()
  material_type!: string;

  @ApiProperty({ enum: ['object', 'external'], isArray: true })
  allowed_sources!: ('object' | 'external')[];
}

export class LmsContentSourceRulesResponseDto {
  @ApiProperty({ type: LmsContentSourceRuleDto, isArray: true })
  rules!: LmsContentSourceRuleDto[];
}
