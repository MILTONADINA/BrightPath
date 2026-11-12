import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import {
  PROVIDER_EVIDENCE_CONFLICTS,
  PROVIDER_INTENT_STATES,
  type ProviderEvidenceConflict,
  type ProviderIntentState,
} from './finance-collection-provider.dto';

/** Default page size of the operator reconciliation list. */
export const PROVIDER_RECONCILE_DEFAULT_LIMIT = 25;
/** Hard cap of one page (API Requirements: limit 1..100). */
export const PROVIDER_RECONCILE_MAX_LIMIT = 100;

/**
 * FR-026 / US-19.8: operator list of provider intents in the caller's schools.
 * Defaults to the still-indeterminate intents a reconciler works on.
 */
export class FinanceCollectionProviderReconcileListQueryDto {
  @ApiPropertyOptional({
    enum: PROVIDER_INTENT_STATES,
    default: 'indeterminate',
    description: 'Server-declared intent state to list',
  })
  @IsOptional()
  @IsIn(PROVIDER_INTENT_STATES)
  state?: ProviderIntentState;

  @ApiPropertyOptional({ format: 'uuid', description: 'Opaque cursor (last id)' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: PROVIDER_RECONCILE_MAX_LIMIT,
    default: PROVIDER_RECONCILE_DEFAULT_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PROVIDER_RECONCILE_MAX_LIMIT)
  limit?: number;
}

export class FinanceCollectionProviderReconcileParamDto {
  @ApiProperty({ format: 'uuid', description: 'Provider intent id' })
  @IsUUID()
  id!: string;
}

/**
 * Reconcile one intent. The client names only its reconcile intent; there is
 * no amount, status, reference, redirect result or receipt field, so no
 * client claim can settle or fail a payment (BP-BLUEPRINT-0344-R03-AC-001).
 */
export class FinanceCollectionProviderReconcileDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client reconcile intent id (sent again as Idempotency-Key)',
  })
  @IsUUID()
  intent_id!: string;
}

export class FinanceCollectionProviderReconcileMoneyDto {
  @ApiProperty({ example: '1500.00', description: 'Exact decimal string' })
  amount!: string;
  @ApiProperty({ example: 'KES', description: 'ISO 4217 code of the intent' })
  currency!: string;
}

export class FinanceCollectionProviderReconcileIntentDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid', description: 'Server-issued effect id' })
  effect_id!: string;
  @ApiProperty({
    enum: PROVIDER_INTENT_STATES,
    description:
      'reserved and indeterminate keep the reservation; only an authenticated settlement fact yields settled',
  })
  state!: ProviderIntentState;
  @ApiProperty({ type: FinanceCollectionProviderReconcileMoneyDto })
  reserved!: FinanceCollectionProviderReconcileMoneyDto;
  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    type: String,
    description: 'Settlement fact id; present only when one exists',
  })
  ledger_settlement_id!: string | null;
  @ApiPropertyOptional({
    enum: PROVIDER_EVIDENCE_CONFLICTS,
    nullable: true,
    type: String,
    description: 'Visible quarantine marker when evidence conflicts',
  })
  evidence_conflict!: ProviderEvidenceConflict | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiPropertyOptional({
    format: 'date-time',
    nullable: true,
    type: String,
    description: 'Last reconciliation check of this intent',
  })
  last_checked_at!: string | null;
  @ApiProperty() version!: number;
}

export class FinanceCollectionProviderReconcilePageDto {
  @ApiProperty({ type: [FinanceCollectionProviderReconcileIntentDto] })
  items!: FinanceCollectionProviderReconcileIntentDto[];
  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  next_cursor!: string | null;
  @ApiProperty({ description: 'True when no further page exists' })
  complete!: boolean;
}

export class FinanceCollectionProviderReconcileResultDto {
  @ApiProperty({ type: FinanceCollectionProviderReconcileIntentDto })
  intent!: FinanceCollectionProviderReconcileIntentDto;
  @ApiProperty({
    description:
      'True only for settled or failed without an evidence conflict; otherwise still indeterminate',
  })
  conclusive!: boolean;
}
