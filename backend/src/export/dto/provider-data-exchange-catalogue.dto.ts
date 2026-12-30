/** feature 74 FR-011..FR-014: exchange catalogue lifecycle DTOs. No DTO
 * carries an actor, author, tenant or school: those come from the session and
 * the path. */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

const CONNECTION = /^[a-z0-9][a-z0-9-]{1,62}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const PLATFORM_EXCHANGE_FAMILIES = [
  'exchange_connections',
  'exchange_schema_versions',
] as const;
export type PlatformExchangeFamily =
  (typeof PLATFORM_EXCHANGE_FAMILIES)[number];
export const EXCHANGE_CONNECTION_KINDS = [
  'government_exam',
  'government_tax',
  'accounting_gl',
  'lms_lti_scorm',
  'identity_registry',
] as const;

export class ExchangeSourceKeyDto {
  @ApiProperty({ minLength: 1, maxLength: 128 })
  @IsString()
  @Length(1, 128)
  @Matches(/\S/)
  source_ref!: string;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  source_version!: number;
}

export class ExchangeSourceDraftDto extends ExchangeSourceKeyDto {
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  publication_version!: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  supersedes_id?: string;

  @ApiProperty({ format: 'date-time', description: 'Source validity start' })
  @IsISO8601()
  effective_from!: string;

  @ApiProperty({ format: 'date-time', description: 'Source validity end' })
  @IsISO8601()
  effective_to!: string;

  @ApiProperty({ minLength: 1, maxLength: 200 })
  @IsString()
  @Length(1, 200)
  @Matches(/\S/)
  provenance_ref!: string;

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @Length(1, 500)
  @Matches(/\S/)
  reason!: string;

  @ApiProperty({ pattern: CONNECTION.source })
  @Matches(CONNECTION)
  connection!: string;
}

/** FR-001 evidence: one retained reference per key; a missing key keeps the
 * connection a candidate. */
export class ExchangeConnectionEvidenceDto {
  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  authoritative_schema_version?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  effective_date?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  legal_owner?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  identifier_provenance_mapping?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  correction_rejection_semantics?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  minimum_disclosure?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  signing_encryption?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  sandbox_certification?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  mixed_version_migration?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  reconciliation?: string;
}

export class ExchangeConnectionSourceDto extends ExchangeSourceDraftDto {
  @ApiProperty({ enum: EXCHANGE_CONNECTION_KINDS })
  @IsIn(EXCHANGE_CONNECTION_KINDS)
  kind!: (typeof EXCHANGE_CONNECTION_KINDS)[number];

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  legal_owner!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  certification_ref!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  schema_authority_ref!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  correction_contract_ref!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  disclosure_contract_ref!: string;

  @ApiPropertyOptional({ type: () => ExchangeConnectionEvidenceDto })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => ExchangeConnectionEvidenceDto)
  evidence?: ExchangeConnectionEvidenceDto;
}

export class ExchangeSchemaSourceDto extends ExchangeSourceDraftDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  connection_publication_id!: string;

  @ApiProperty({ maxLength: 64 })
  @IsString()
  @Length(1, 64)
  version!: string;

  @ApiProperty({ format: 'date' })
  @Matches(DAY)
  schema_effective_from!: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(DAY)
  schema_effective_to?: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  legal_owner!: string;

  @ApiProperty({ enum: ['sandbox', 'certified'] })
  @IsIn(['sandbox', 'certified'])
  certification_status!: 'sandbox' | 'certified';
}

export class ExchangeMappingSourceDto extends ExchangeSourceDraftDto {
  @ApiProperty({ format: 'uuid', description: 'Student or staff record' })
  @IsUUID()
  internal_id!: string;

  @ApiProperty({ maxLength: 128 })
  @IsString()
  @Length(1, 128)
  @Matches(/\S/)
  external_id!: string;

  @ApiProperty({ format: 'date' })
  @Matches(DAY)
  mapping_effective_from!: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(DAY)
  mapping_effective_to?: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  verified_evidence_ref!: string;
}

export class ExchangeSourceDecisionDto extends ExchangeSourceKeyDto {
  @ApiProperty({ enum: ['reviewed', 'revoked'] })
  @IsIn(['reviewed', 'revoked'])
  decision!: 'reviewed' | 'revoked';

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  @Matches(/\S/)
  review_ref!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Length(1, 500)
  @Matches(/\S/)
  reason!: string;
}

export class ExchangePlatformDecisionDto extends ExchangeSourceDecisionDto {
  @ApiProperty({ enum: PLATFORM_EXCHANGE_FAMILIES })
  @IsIn(PLATFORM_EXCHANGE_FAMILIES)
  family!: PlatformExchangeFamily;
}

export class ExchangePlatformPublicationDto extends ExchangeSourceKeyDto {
  @ApiProperty({ enum: PLATFORM_EXCHANGE_FAMILIES })
  @IsIn(PLATFORM_EXCHANGE_FAMILIES)
  family!: PlatformExchangeFamily;
}

export class ExchangeMappingDecisionDto extends ExchangeSourceDecisionDto {
  @ApiPropertyOptional({
    format: 'date',
    description: 'Last effective day; required to revoke a published mapping',
  })
  @IsOptional()
  @Matches(DAY)
  effective_to?: string;
}

export class ExchangeSourceStateDto {
  @ApiProperty() state!: string;
  @ApiProperty() source_ref!: string;
  @ApiProperty() source_version!: number;
}

export class ExchangeDecisionViewDto {
  @ApiProperty() decision!: string;
  @ApiProperty() decision_version!: number;
}

export class ExchangePublicationReceiptDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() family!: string;
  @ApiProperty() catalogue_key!: string;
  @ApiProperty() publication_version!: number;
  @ApiProperty() source_ref!: string;
  @ApiProperty() source_version!: number;
  @ApiProperty() target_ref!: string;
}

export class ExchangeSourceViewDto {
  @ApiProperty() family!: string;
  @ApiProperty() source_ref!: string;
  @ApiProperty() source_version!: number;
  @ApiProperty({ type: 'object', additionalProperties: true })
  source!: object;
  @ApiProperty({ enum: ['draft', 'reviewed', 'revoked'] }) state!: string;
  @ApiProperty({ type: String, nullable: true })
  publication_id!: string | null;
  @ApiProperty({ type: Number, nullable: true })
  publication_version!: number | null;
}

export class ExchangeSchemaActivationDto {
  @ApiProperty() version!: string;
  @ApiProperty({ enum: ['active'] }) status!: 'active';
}
