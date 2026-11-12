import {
  ApiProperty,
  ApiPropertyOptional,
  type ApiPropertyOptions,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  ValidateNested,
} from 'class-validator';

/**
 * Feature 74 FR-005 / US-74.2 inbound import DTOs. An inbound authoritative
 * result (exam result, identity result, external ledger entry) is evaluated
 * and, in release 1, always refused: nothing here is ever persisted as
 * authoritative and no ledger entry is ever auto-posted.
 */

const CONNECTION = /^[a-z0-9][a-z0-9-]{1,62}$/;

export const PROVIDER_DATA_EXCHANGE_IMPORT_KINDS = [
  'exam_result',
  'identity_result',
  'ledger_entry',
] as const;
export type ProviderDataExchangeImportKind =
  (typeof PROVIDER_DATA_EXCHANGE_IMPORT_KINDS)[number];

export const PROVIDER_DATA_EXCHANGE_MATCH_BASES = [
  'verified_identifier',
  'name',
  'text_reference',
] as const;

/**
 * OpenAPI property for match_basis. x-enum-varnames renames only the generated
 * client member: the wire value 'name' would otherwise collide with the
 * generated Dart EnumClass.name member. Wire values are unchanged.
 */
const PROVIDER_DATA_EXCHANGE_MATCH_BASIS_PROPERTY: ApiPropertyOptions & {
  'x-enum-varnames': string[];
} = {
  enum: [...PROVIDER_DATA_EXCHANGE_MATCH_BASES],
  'x-enum-varnames': ['verifiedIdentifier', 'personName', 'textReference'],
  description:
    'How the record names its subject. Only verified_identifier can ever be considered; a name or text reference never selects a learner.',
};

export class ProviderDataExchangeImportRecordDto {
  @ApiProperty(PROVIDER_DATA_EXCHANGE_MATCH_BASIS_PROPERTY)
  @IsIn(PROVIDER_DATA_EXCHANGE_MATCH_BASES)
  match_basis!: (typeof PROVIDER_DATA_EXCHANGE_MATCH_BASES)[number];

  @ApiPropertyOptional({
    maxLength: 128,
    nullable: true,
    description:
      'External identifier issued by the connection (required for verified_identifier); never echoed or logged',
  })
  @IsOptional()
  @IsString()
  @Length(1, 128)
  external_id?: string;

  @ApiPropertyOptional({
    maxLength: 200,
    nullable: true,
    description:
      'Name or free-text reference carried by the file; never used to select a learner, never stored or logged',
  })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  subject_reference?: string;

  @ApiProperty({
    example: '2026-03-14',
    description: 'School-local calendar date of the record',
  })
  @IsISO8601({ strict: true })
  record_date!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Result fields; never persisted, echoed or logged',
  })
  @IsObject()
  values!: Record<string, unknown>;
}

export class ProviderDataExchangeImportDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client intent; a replay returns the original refusal without a second audit fact',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ example: 'knec-results' })
  @Matches(CONNECTION)
  connection!: string;

  @ApiProperty({ enum: PROVIDER_DATA_EXCHANGE_IMPORT_KINDS })
  @IsIn(PROVIDER_DATA_EXCHANGE_IMPORT_KINDS)
  kind!: ProviderDataExchangeImportKind;

  @ApiProperty({
    type: [ProviderDataExchangeImportRecordDto],
    minItems: 1,
    maxItems: 100,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ProviderDataExchangeImportRecordDto)
  records!: ProviderDataExchangeImportRecordDto[];
}

/** One typed per-record correction; carries the record position, never its content. */
export class ProviderDataExchangeImportCorrectionDto {
  @ApiProperty({ minimum: 0 })
  index!: number;

  @ApiProperty({ example: 'external_identifier' })
  field!: string;

  @ApiProperty({ example: 'name_match_never_selects' })
  reason!: string;

  @ApiProperty({ example: 'EXCHANGE.IDENTITY.AMBIGUOUS' })
  code!: string;
}

/** The `details` of every import refusal (the only answer in release 1). */
export class ProviderDataExchangeImportRefusalDto {
  @ApiProperty({ format: 'uuid' })
  intent_id!: string;

  @ApiProperty({ enum: PROVIDER_DATA_EXCHANGE_IMPORT_KINDS })
  kind!: ProviderDataExchangeImportKind;

  @ApiProperty({ description: 'Always false: nothing is posted or stored' })
  persisted!: boolean;

  @ApiProperty({ type: [ProviderDataExchangeImportCorrectionDto] })
  corrections!: ProviderDataExchangeImportCorrectionDto[];
}
