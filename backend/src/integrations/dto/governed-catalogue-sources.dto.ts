import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

const INT4 = 2_147_483_647;
/** A source reference travels in a path, so it holds no separator. */
export const SOURCE_REF = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
/** A provider evidence reference names a record; it is never a URL. */
const NOT_A_URL = /^(?!.*:\/\/)[\s\S]*\S[\s\S]*$/;
const given = (_: object, value: unknown) =>
  value !== undefined && value !== null;

/** What every staged source carries. The author is the signed-in person and
 * the scope comes from the route, so neither is a field. */
export class CatalogueSourceEnvelopeDto {
  @ApiProperty({ format: 'uuid', description: 'The caller intent (FR-016)' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 128 })
  @Matches(SOURCE_REF)
  sourceRef!: string;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(INT4)
  sourceVersion!: number;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(INT4)
  publicationVersion!: number;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  provenanceRef!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effectiveFrom!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effectiveTo!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @ValidateIf(given)
  @IsUUID()
  supersedesId?: string | null;
}

export class ProviderContractSourceDto extends CatalogueSourceEnvelopeDto {
  @ApiProperty({ maxLength: 96 })
  @Matches(/^[a-z0-9][a-z0-9._-]{0,95}$/)
  providerOperation!: string;

  @ApiProperty({ enum: ['payment', 'communication'] })
  @IsIn(['payment', 'communication'])
  callbackClass!: 'payment' | 'communication';

  @ApiProperty({ enum: ['hmac-sha256'] })
  @IsIn(['hmac-sha256'])
  algorithm!: 'hmac-sha256';

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(86_400)
  replayWindowSeconds!: number;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(10_485_760)
  payloadMaxBytes!: number;
}

/** An optional evidence reference: absent means the evidence is missing. */
function EvidenceRef(): PropertyDecorator {
  return (target, key) => {
    for (const decorate of [
      ApiPropertyOptional({ type: String, nullable: true, maxLength: 128 }),
      ValidateIf(given),
      IsString(),
      MaxLength(128),
      Matches(NOT_A_URL),
    ])
      decorate(target, key);
  };
}

export class VideoEvidenceSourceDto extends CatalogueSourceEnvelopeDto {
  @ApiProperty({ enum: ['schedule', 'join', 'record'] })
  @IsIn(['schedule', 'join', 'record'])
  operation!: 'schedule' | 'join' | 'record';

  @EvidenceRef() providerRef?: string | null;
  @EvidenceRef() accountRef?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @ValidateIf(given)
  @Matches(/^[A-Z]{2}$/)
  countryCode?: string | null;

  @EvidenceRef() agePolicyRef?: string | null;
  @EvidenceRef() privacyEvidenceRef?: string | null;
  @EvidenceRef() accessibilityEvidenceRef?: string | null;
  @EvidenceRef() custodyRef?: string | null;
  @EvidenceRef() webhookReconciliationRef?: string | null;
  @EvidenceRef() outageRef?: string | null;
  @EvidenceRef() residencyRetentionRef?: string | null;
  @EvidenceRef() costOwnerRef?: string | null;
  @EvidenceRef() killSwitchRef?: string | null;

  @ApiProperty()
  @IsBoolean()
  killSwitchTripped!: boolean;
}

export class CatalogueSourceDecisionDto {
  @ApiProperty({ format: 'uuid', description: 'The caller intent (FR-016)' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ['reviewed', 'revoked'] })
  @IsIn(['reviewed', 'revoked'])
  decision!: 'reviewed' | 'revoked';

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reviewRef!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

/** A publication names no terms: they are the reviewed source. */
export class CataloguePublishDto {
  @ApiProperty({ format: 'uuid', description: 'The caller intent (FR-016)' })
  @IsUUID()
  intent_id!: string;
}
