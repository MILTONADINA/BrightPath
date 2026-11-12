import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

/** Feature 74 DTOs (BPB-PROVIDER-DATA-EXCHANGE). Every mutation carries intent_id. */

const SLUG = /^[a-z][a-z0-9_.-]{1,63}$/;
const CONNECTION = /^[a-z0-9][a-z0-9-]{1,62}$/;

export const PROVIDER_DATA_EXCHANGE_CHANNELS = [
  'email',
  'sftp',
  'api',
  'manual_upload',
] as const;
export const PROVIDER_DATA_EXCHANGE_DATASETS = ['students', 'staff'] as const;
export const PROVIDER_DATA_EXCHANGE_RECEIPT_KINDS = [
  'accepted',
  'rejected',
  'correction_required',
] as const;

export class ProviderDataExchangeRegisterRecipientDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same recipient',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ minLength: 1, maxLength: 200 })
  @IsString()
  @Length(1, 200)
  @Matches(/\S/, { message: 'display_name must not be blank' })
  display_name!: string;

  @ApiProperty({ enum: PROVIDER_DATA_EXCHANGE_CHANNELS })
  @IsIn(PROVIDER_DATA_EXCHANGE_CHANNELS)
  channel!: (typeof PROVIDER_DATA_EXCHANGE_CHANNELS)[number];

  @ApiProperty({
    maxLength: 320,
    description:
      'Destination address; stored only as a hash, never echoed back',
  })
  @IsString()
  @Length(3, 320)
  address!: string;

  @ApiProperty({
    type: [String],
    minItems: 1,
    maxItems: 20,
    description: 'Each purpose is its own disclosure operation',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique()
  @Matches(SLUG, { each: true })
  purposes!: string[];
}

export class ProviderDataExchangeRecordDto {
  @ApiProperty({
    format: 'uuid',
    description: 'BrightPath identifier of the record subject',
  })
  @IsUUID()
  internal_id!: string;

  @ApiProperty({
    example: '2026-03-14',
    description: 'School-local calendar date of the record',
  })
  @IsISO8601({ strict: true })
  record_date!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Schema fields of the record',
  })
  @IsObject()
  values!: Record<string, unknown>;
}

export class ProviderDataExchangeSubmitDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the original submission',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ example: 'ministry-returns' })
  @Matches(CONNECTION)
  connection!: string;

  @ApiProperty({ example: '2025-A', maxLength: 64 })
  @IsString()
  @Length(1, 64)
  schema_version!: string;

  @ApiProperty({ example: 'statutory_return' })
  @Matches(SLUG)
  purpose!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'The submission this one corrects (a correction is a new submission)',
  })
  @IsOptional()
  @IsUUID()
  corrects_submission_id?: string;

  @ApiProperty({
    type: [ProviderDataExchangeRecordDto],
    minItems: 1,
    maxItems: 100,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ProviderDataExchangeRecordDto)
  records!: ProviderDataExchangeRecordDto[];
}

export class ProviderDataExchangeCorrectionDto {
  @ApiProperty({ maxLength: 128 })
  @IsString()
  @Length(1, 128)
  field!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Length(1, 500)
  reason!: string;

  @ApiPropertyOptional({ maxLength: 64 })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  schema_version?: string;
}

export class ProviderDataExchangeRecordReceiptDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same receipt',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: PROVIDER_DATA_EXCHANGE_RECEIPT_KINDS })
  @IsIn(PROVIDER_DATA_EXCHANGE_RECEIPT_KINDS)
  kind!: (typeof PROVIDER_DATA_EXCHANGE_RECEIPT_KINDS)[number];

  @ApiPropertyOptional({ maxLength: 128 })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  external_reference?: string;

  @ApiProperty({ type: [ProviderDataExchangeCorrectionDto], maxItems: 100 })
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ProviderDataExchangeCorrectionDto)
  corrections!: ProviderDataExchangeCorrectionDto[];

  @ApiProperty({ example: '2026-11-10T12:00:00Z' })
  @IsISO8601({ strict: true })
  received_at!: string;
}

export class ProviderDataExchangeCreateExportSnapshotDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client intent; a replay returns the original snapshot, never a second disclosure',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: PROVIDER_DATA_EXCHANGE_DATASETS })
  @IsIn(PROVIDER_DATA_EXCHANGE_DATASETS)
  dataset!: (typeof PROVIDER_DATA_EXCHANGE_DATASETS)[number];

  @ApiProperty({ example: 'statutory_return' })
  @Matches(SLUG)
  purpose!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  recipient_id!: string;

  @ApiPropertyOptional({
    type: [String],
    maxItems: 100,
    description:
      'Subset of the purpose allowlist; empty means the whole allowlist',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  columns?: string[];

  @ApiProperty({
    description: 'Must be true: bytes already delivered cannot be recalled',
  })
  @IsBoolean()
  acknowledge_irreversible!: boolean;
}

export class ProviderDataExchangeDiagnosticsEnvironmentDto {
  @ApiProperty({ example: 'production' })
  @Matches(/^[a-z][a-z0-9-]{1,31}$/)
  environment!: string;
}
