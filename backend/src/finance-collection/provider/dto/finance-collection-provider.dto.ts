import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsUUID, Matches } from 'class-validator';

export const PROVIDER_INTENT_STATES = [
  'reserved',
  'indeterminate',
  'settled',
  'failed',
] as const;
export type ProviderIntentState = (typeof PROVIDER_INTENT_STATES)[number];

export const PROVIDER_EVIDENCE_CONFLICTS = [
  'contradictory_evidence',
  'wrong_account_evidence',
  'amount_or_currency_mismatch',
  'late_success_after_failure',
] as const;
export type ProviderEvidenceConflict =
  (typeof PROVIDER_EVIDENCE_CONFLICTS)[number];

/** Catalogue operation id: short opaque key, never a URL or a credential. */
export const CATALOGUE_OPERATION_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{2,119}$/;

/**
 * FR-025 / US-19.6: reserve and initiate one provider payment. The client
 * names only its intent, the admitted operation and the obligation. Amount,
 * currency, merchant account and callback identity are server-derived and
 * are not fields of this DTO; any extra field (including card data or a
 * credential) is refused by the global whitelist (FR-012).
 */
export class FinanceCollectionProviderIntentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (ZERO_OR_ONE charge effect)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    pattern: CATALOGUE_OPERATION_ID_PATTERN.source,
    description: 'Admitted provider catalogue_operation_id',
  })
  @IsString()
  @Matches(CATALOGUE_OPERATION_ID_PATTERN)
  catalogue_operation_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Obligation (invoice) id' })
  @IsUUID()
  invoice_id!: string;
}

export class FinanceCollectionProviderIntentResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ format: 'uuid', description: 'Server-issued effect id' })
  effect_id!: string;
  @ApiProperty() catalogue_operation_id!: string;
  @ApiProperty({ format: 'uuid' }) invoice_id!: string;
  @ApiProperty({
    enum: PROVIDER_INTENT_STATES,
    description:
      'reserved and indeterminate keep the reservation; only an authenticated settlement fact yields settled',
  })
  state!: ProviderIntentState;
  @ApiProperty({
    example: '1500.00',
    description: 'Server-derived reserved amount (exact decimal string)',
  })
  reserved_amount!: string;
  @ApiProperty({ example: 'KES' }) currency!: string;
  @ApiPropertyOptional({
    enum: PROVIDER_EVIDENCE_CONFLICTS,
    nullable: true,
    type: String,
    description: 'Visible dispute marker when evidence conflicts',
  })
  evidence_conflict!: ProviderEvidenceConflict | null;
  @ApiProperty() version!: number;
}

export class FinanceCollectionProviderIntentParamDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id!: string;
}

export class FinanceCollectionProviderCallbackParamDto {
  @ApiProperty({ pattern: CATALOGUE_OPERATION_ID_PATTERN.source })
  @IsString()
  @Matches(CATALOGUE_OPERATION_ID_PATTERN)
  operationId!: string;
}

/** Generic acknowledgement: identical for accepted and rejected evidence. */
export class FinanceCollectionProviderCallbackAckDto {
  @ApiProperty({ example: true }) received!: true;
}
