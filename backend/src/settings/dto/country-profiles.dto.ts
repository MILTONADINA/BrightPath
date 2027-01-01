import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { queryInt } from '../../common/dto/query-int.transform';
import {
  CONTACT_KINDS,
  LABEL_SET_KINDS,
} from '../country-profiles-locale.helper';
import {
  COUNTRY_PROFILE_CATALOGUE_STATUSES,
  TEXT_DIRECTIONS,
  type CountryProfileCatalogueStatus,
} from '../../common/country-profiles/profile-proposal.validator';

/**
 * Feature 11 DTOs (API Requirements). `ENABLED` is not a catalogue status and
 * is absent from every enum here: activation belongs to the signed release
 * profile (ADR-007), never to the catalogue.
 */
export const COUNTRY_PROFILE_STATUSES = COUNTRY_PROFILE_CATALOGUE_STATUSES;
export type CountryProfileStatus = CountryProfileCatalogueStatus;

const ALPHA2 = /^[A-Z]{2}$/;

/** PageQueryDto for the catalogue list: keyset, default 25, max 100. */
export class CountryProfilePageQueryDto {
  @ApiPropertyOptional({
    type: 'integer',
    default: 25,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Transform(({ value }) => queryInt(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 25;

  @ApiPropertyOptional({
    description: 'Opaque keyset cursor from next_cursor.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  after?: string;

  @ApiPropertyOptional({
    description: 'Filter by ISO 3166-1 alpha-2 code.',
    example: 'GH',
  })
  @IsOptional()
  @Matches(ALPHA2)
  country_code?: string;
}

export class CountryProfileSelectDto {
  @ApiProperty({ example: 'GH', description: 'ISO 3166-1 alpha-2 code.' })
  @Matches(ALPHA2)
  country_code!: string;

  @ApiProperty({ type: 'integer', minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  version!: number;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description:
      'Id of the selection the caller last read; required when one exists. A stale base answers 409.',
  })
  @IsOptional()
  @IsUUID()
  base_version?: string | null;

  @ApiProperty({
    format: 'uuid',
    description:
      'Client intent id; a retry with the same id returns the stored selection.',
  })
  @IsUUID()
  intent_id!: string;
}

export class CountryProfileValidateContactDto {
  @ApiProperty({ enum: CONTACT_KINDS })
  @IsIn(CONTACT_KINDS)
  kind!: (typeof CONTACT_KINDS)[number];

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  value!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description:
      'Informational only. Rules always come from the caller school selected profile version.',
  })
  @IsOptional()
  @Matches(ALPHA2)
  country_hint?: string | null;
}

export class CountryProfileValidateNameDto {
  @ApiProperty({
    maxLength: 4000,
    description: 'Full name exactly as written; never split or folded.',
  })
  @IsString()
  @MaxLength(4000)
  value!: string;
}

export class CountryProfileUpdateLabelSetDto {
  @ApiProperty({ enum: LABEL_SET_KINDS })
  @IsIn(LABEL_SET_KINDS)
  label_set!: (typeof LABEL_SET_KINDS)[number];

  @ApiProperty({
    type: [String],
    description: 'Configured values; must include NOT_RECORDED.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  values!: string[];

  @ApiProperty({
    description: 'Reference to the approved purpose for collecting this label.',
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  purpose_ref!: string;

  @ApiPropertyOptional({
    maximum: 2147483647,
    type: 'integer',
    nullable: true,
    description: 'Version the caller last read; stale answers 409.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version?: number | null;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class CountryProfileUpsertDto {
  @ApiProperty({ type: 'integer', minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  version!: number;

  @ApiProperty({
    enum: COUNTRY_PROFILE_STATUSES,
    description: 'ENABLED is never accepted.',
  })
  @IsString()
  @MaxLength(32)
  status!: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  institution_types!: string[];

  @ApiProperty({ type: [String], example: ['en'] })
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(35, { each: true })
  locales!: string[];

  @ApiProperty({ type: [String], example: ['Latn'] })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(10, { each: true })
  scripts!: string[];

  @ApiProperty({ enum: TEXT_DIRECTIONS })
  @IsIn(TEXT_DIRECTIONS)
  direction!: (typeof TEXT_DIRECTIONS)[number];

  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsObject()
  timezone_policy!: Record<string, unknown>;

  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsObject()
  calendar_policy!: Record<string, unknown>;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'phone/address/name/label_sets rule sets only.',
  })
  @IsObject()
  rules!: Record<string, unknown>;

  @ApiProperty({ type: [String], example: ['GHS'] })
  @IsArray()
  @ArrayMaxSize(10)
  @Matches(/^[A-Z]{3}$/, { each: true })
  currencies!: string[];

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description:
      'Content-addressed device envelope ref `<path>@sha256:<hex>`; required for EVIDENCED.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  device_envelope_ref?: string | null;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'array', items: { type: 'string' } },
    description:
      'Per-claim content-addressed evidence refs; every claim needs evidence for EVIDENCED.',
  })
  @IsObject()
  evidence_refs!: Record<string, string[]>;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

// ---------------------------------------------------------------- responses

export class CountryProfileSummaryDto {
  @ApiProperty({ example: 'GH' }) country_code!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ enum: COUNTRY_PROFILE_STATUSES })
  status!: CountryProfileStatus;
  @ApiProperty({ type: [String] }) locales!: string[];
  @ApiProperty({ type: [String] }) currencies!: string[];
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  evidenced_at!: string | null;
}

export class CountryProfilePageDto {
  @ApiProperty({ type: [CountryProfileSummaryDto] })
  @Type(() => CountryProfileSummaryDto)
  items!: CountryProfileSummaryDto[];

  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class CountryProfilePublicationBlockerDto {
  @ApiProperty() claim!: string;
  @ApiProperty({ enum: ['NO_EVIDENCE', 'NOT_VERIFIED'] }) problem!: string;
}

export class CountryProfileVersionDto extends CountryProfileSummaryDto {
  @ApiPropertyOptional({
    type: [CountryProfilePublicationBlockerDto],
    description: 'On a proposal: what is missing before it can be published',
  })
  publication_blockers?: CountryProfilePublicationBlockerDto[];

  @ApiProperty({ type: [String] }) institution_types!: string[];
  @ApiProperty({ type: [String] }) scripts!: string[];
  @ApiProperty({ enum: TEXT_DIRECTIONS }) direction!: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  timezone_policy!: Record<string, unknown>;
  @ApiProperty({ type: 'object', additionalProperties: true })
  calendar_policy!: Record<string, unknown>;
  @ApiProperty({ type: 'object', additionalProperties: true }) rules!: Record<
    string,
    unknown
  >;
  @ApiProperty({ type: String, nullable: true }) device_envelope_ref!:
    string | null;
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'array', items: { type: 'string' } },
  })
  evidence_refs!: Record<string, string[]>;
}

export class CountryProfileSelectionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Also the base_version for the next change.',
  })
  id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() country_code!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) effective_from!: string;
  @ApiProperty({ format: 'uuid' }) selected_by!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
}

export class CountryProfileSelectionResponseDto {
  @ApiProperty({ type: CountryProfileSelectionDto, nullable: true })
  @Type(() => CountryProfileSelectionDto)
  selection!: CountryProfileSelectionDto | null;

  @ApiProperty({ type: CountryProfileSummaryDto, nullable: true })
  @Type(() => CountryProfileSummaryDto)
  profile!: CountryProfileSummaryDto | null;
}

export class CountryProfileReasonDto {
  @ApiProperty() code!: string;
  @ApiProperty() rule_id!: string;
  @ApiProperty({
    description: 'Plain-language guidance; never echoes the value.',
  })
  message!: string;
}

export class CountryProfileContactValidationDto {
  @ApiProperty() valid!: boolean;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Canonical identity (E.164 or entered text).',
  })
  canonical!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Display rendering; never identity.',
  })
  display!: string | null;
  @ApiProperty({ type: [CountryProfileReasonDto] })
  reasons!: CountryProfileReasonDto[];
  @ApiProperty({ example: 'GH' }) profile_country_code!: string;
  @ApiProperty({ type: 'integer' }) profile_version!: number;
}

export class CountryProfileNameValidationDto {
  @ApiProperty() valid!: boolean;
  @ApiProperty({ enum: [true] }) preserved!: true;
  @ApiProperty({ type: [CountryProfileReasonDto] })
  reasons!: CountryProfileReasonDto[];
}

export class CountryProfileLabelSetDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ enum: LABEL_SET_KINDS }) label_set!: string;
  @ApiProperty({ type: [String] }) values!: string[];
  @ApiProperty() purpose_ref!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
}
