import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import {
  LocalePolicyIntentDto,
  LocalePolicyPageMetaDto,
} from './locale-policy-common.dto';

export const SCHEMA_VARIANT_KINDS = [
  'curriculum',
  'calendar',
  'accreditor',
] as const;
export const SCHEMA_VARIANT_AVAILABILITY = ['admitted', 'unavailable'] as const;

export class LocalePolicyDraftSchemaVariantDto extends LocalePolicyIntentDto {
  @ApiProperty({ enum: SCHEMA_VARIANT_KINDS })
  @IsIn(SCHEMA_VARIANT_KINDS)
  kind!: (typeof SCHEMA_VARIANT_KINDS)[number];

  @ApiProperty({ maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code!: string;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiProperty({ maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  version!: string;

  @ApiProperty({ type: [String], minItems: 1, maxItems: 20 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(50, { each: true })
  institution_types!: string[];

  @ApiProperty({
    enum: SCHEMA_VARIANT_AVAILABILITY,
    description: 'unavailable withdraws the line from selection',
  })
  @IsIn(SCHEMA_VARIANT_AVAILABILITY)
  availability!: (typeof SCHEMA_VARIANT_AVAILABILITY)[number];

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The published version of the same kind and code it replaces',
  })
  @IsOptional()
  @IsUUID('4')
  supersedes_variant_id?: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effective_from!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class LocalePolicySchemaVariantDraftDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: SCHEMA_VARIANT_KINDS }) kind!: string;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
  @ApiProperty() version!: string;
  @ApiProperty({ type: [String] }) institution_types!: string[];
  @ApiProperty({ enum: SCHEMA_VARIANT_AVAILABILITY }) availability!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_variant_id!: string | null;

  @ApiProperty({ format: 'date-time' }) effective_from!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiPropertyOptional({
    description: 'List only: false when a newer draft of the line exists',
  })
  is_newest?: boolean;
}

export class LocalePolicySchemaVariantPublicationDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) variant_id!: string;
  @ApiProperty({ format: 'uuid' }) draft_id!: string;
  @ApiProperty({ enum: SCHEMA_VARIANT_KINDS }) kind!: string;
  @ApiProperty() code!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_variant_id!: string | null;

  @ApiProperty({ format: 'date-time' }) effective_from!: string;
  @ApiProperty() decision_ref!: string;
  @ApiProperty({ format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ format: 'uuid' }) published_by!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class LocalePolicySchemaVariantDraftPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [LocalePolicySchemaVariantDraftDto] })
  data!: LocalePolicySchemaVariantDraftDto[];

  @ApiProperty({ type: LocalePolicyPageMetaDto })
  meta!: LocalePolicyPageMetaDto;
}

export class LocalePolicySchemaVariantPublicationPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [LocalePolicySchemaVariantPublicationDto] })
  data!: LocalePolicySchemaVariantPublicationDto[];

  @ApiProperty({ type: LocalePolicyPageMetaDto })
  meta!: LocalePolicyPageMetaDto;
}
