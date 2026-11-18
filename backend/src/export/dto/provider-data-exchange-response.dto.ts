import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PROVIDER_DATA_EXCHANGE_RECEIPT_KINDS,
  ProviderDataExchangeCorrectionDto,
} from './provider-data-exchange.dto';

/**
 * Feature 74 mutation and detail responses. No payload, address or record
 * value is ever echoed; timestamps are ISO-8601 strings.
 */
export class ProviderDataExchangeSubmissionCorrectionViewDto {
  @ApiProperty({ example: 'external_identifier' }) field!: string;
  @ApiProperty({ example: 'mapping_not_effective' }) reason!: string;
  @ApiPropertyOptional() schemaVersion?: string;
  @ApiPropertyOptional({ format: 'uuid' }) internalId?: string;
  @ApiPropertyOptional({ example: 'IDENTIFIER_MAPPING_NOT_EFFECTIVE' })
  code?: string;
}

export class ProviderDataExchangeReceiptViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: PROVIDER_DATA_EXCHANGE_RECEIPT_KINDS }) kind!: string;
  @ApiProperty({ nullable: true, type: String })
  external_reference!: string | null;
  @ApiProperty({ type: [ProviderDataExchangeCorrectionDto] })
  corrections!: ProviderDataExchangeCorrectionDto[];
  @ApiProperty({ format: 'date-time' }) received_at!: string;
  @ApiProperty({ format: 'date-time' }) recorded_at!: string;
}

export class ProviderDataExchangeSubmissionDetailDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() connection!: string;
  @ApiProperty() schema_version!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty({ enum: ['refused', 'pending', 'sent', 'indeterminate'] })
  status!: string;
  @ApiProperty({ nullable: true, type: String }) refusal_code!: string | null;
  @ApiProperty({ type: [ProviderDataExchangeSubmissionCorrectionViewDto] })
  corrections!: ProviderDataExchangeSubmissionCorrectionViewDto[];
  @ApiProperty() record_count!: number;
  @ApiProperty() accepted_count!: number;
  @ApiProperty() is_partial!: boolean;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  corrects_submission_id!: string | null;
  @ApiProperty({
    enum: PROVIDER_DATA_EXCHANGE_RECEIPT_KINDS,
    nullable: true,
    type: String,
    description: 'Kind of the latest receipt; null before any receipt',
  })
  latest_receipt_kind!: string | null;
  @ApiProperty({
    type: [ProviderDataExchangeReceiptViewDto],
    description: 'Receipt chain, oldest first (at most 100)',
  })
  receipts!: ProviderDataExchangeReceiptViewDto[];
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}
