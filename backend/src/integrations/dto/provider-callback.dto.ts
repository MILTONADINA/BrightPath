import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  PROVIDER_CALLBACK_RECEIPT_STATES,
  PROVIDER_CALLBACK_RECONCILE_OUTCOMES,
  type ProviderCallbackReconcileOutcome,
} from '../provider-callback-receipt.helper';

/** Path parameter of POST /integrations/callbacks/:providerOperation. */
export class ApiProviderObservabilityCallbackParamDto {
  @ApiProperty({ example: 'resend.email.delivery-status' })
  @IsString()
  @Matches(/^[a-z0-9]+(?:[.-][a-z0-9]+){1,7}$/)
  @MaxLength(96)
  providerOperation!: string;
}

/** Provider-appropriate acknowledgement (same shape for new and duplicate). */
export class ApiProviderObservabilityCallbackAckDto {
  @ApiProperty({ enum: [true] })
  received!: true;

  @ApiProperty({ enum: PROVIDER_CALLBACK_RECEIPT_STATES })
  state!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Retained idempotent result: allowlisted scalar fields only',
  })
  result!: Record<string, unknown>;
}

export class ApiProviderObservabilityReceiptIdParamDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id!: string;
}

export class ApiProviderObservabilityReceiptDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() provider_operation!: string;
  @ApiProperty() contract_version!: number;
  @ApiProperty({ enum: ['sandbox', 'production'] }) environment!: string;
  @ApiProperty({ enum: PROVIDER_CALLBACK_RECEIPT_STATES }) state!: string;
  @ApiProperty() received_at!: string;
  @ApiProperty() duplicate_count!: number;
  @ApiProperty() version!: number;
  @ApiProperty({ type: 'object', additionalProperties: true })
  retained_result!: Record<string, unknown>;
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;
  @ApiProperty({ description: 'Open reconciliation records for this receipt' })
  open_reconciliations!: number;
}

/** Body of POST /integrations/callbacks/receipts/:id/reconcile. */
export class ApiProviderObservabilityReconcileDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (idempotency)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    description: 'Receipt version the operator reviewed',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ enum: PROVIDER_CALLBACK_RECONCILE_OUTCOMES })
  @IsIn(PROVIDER_CALLBACK_RECONCILE_OUTCOMES as unknown as string[])
  outcome!: ProviderCallbackReconcileOutcome;

  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}
