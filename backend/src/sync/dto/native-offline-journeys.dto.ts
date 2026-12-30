/**
 * Feature 25 (BPA-NATIVE-OFFLINE-JOURNEYS) wire contract.
 *
 * - The generated failure schema (FR-001/FR-003): distinct from every success
 *   schema, carries a stable code, correlation id, registry binding and typed
 *   redacted details.
 * - The registry publication (FR-001/FR-002).
 * - The intent registration and status-by-intent read (FR-009, US-25.4).
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  ERROR_CLIENT_TRANSITIONS,
  ERROR_DISCLOSURE,
  ERROR_RECONCILIATION,
  ERROR_RETRYABILITY,
} from '../../common/errors/error-contract.registry';

// ---------------------------------------------------------------- failure

export class NativeOfflineJourneysErrorBodyDto {
  @ApiProperty({ example: 'SYNC.CONFLICT' })
  code!: string;

  @ApiProperty({ description: 'Redacted, safe human-readable message' })
  message!: string;

  @ApiProperty({ example: 'error.sync.conflict' })
  message_key!: string;

  @ApiProperty({ description: 'Support lookup id; also the X-Request-Id' })
  correlation_id!: string;

  @ApiProperty({ example: 1 })
  envelope_version!: number;

  @ApiProperty()
  retryable!: boolean;

  @ApiProperty({ enum: ERROR_RETRYABILITY })
  retryability!: string;

  @ApiProperty({ enum: ERROR_RECONCILIATION })
  reconciliation!: string;

  @ApiProperty({ enum: ERROR_CLIENT_TRANSITIONS })
  client_transition!: string;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    description: 'Typed details allowlisted by the registry entry',
  })
  details?: Record<string, unknown>;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    description: 'Safe validation field paths (VALIDATION.FAILED only)',
  })
  errors?: Record<string, string[]>;
}

export class NativeOfflineJourneysErrorMetaDto {
  @ApiProperty() timestamp!: string;
  @ApiProperty() path!: string;
  @ApiProperty() method!: string;
}

/** The ONE failure envelope; never reused as a success schema. */
export class NativeOfflineJourneysErrorEnvelopeDto {
  @ApiProperty({ enum: [false] })
  success!: false;

  @ApiProperty({ nullable: true, type: Object, example: null })
  data!: null;

  @ApiProperty({ type: NativeOfflineJourneysErrorBodyDto })
  error!: NativeOfflineJourneysErrorBodyDto;

  @ApiProperty({ type: NativeOfflineJourneysErrorMetaDto })
  meta!: NativeOfflineJourneysErrorMetaDto;
}

// ---------------------------------------------------------------- registry

export class NativeOfflineJourneysRegistryEntryDto {
  @ApiProperty() code!: string;
  @ApiProperty() status!: number;
  @ApiProperty() meaning!: string;
  @ApiProperty() message_key!: string;
  @ApiProperty({ type: [String] }) details!: string[];
  @ApiProperty({ enum: ERROR_RETRYABILITY }) retryability!: string;
  @ApiProperty({ enum: ERROR_RECONCILIATION }) reconciliation!: string;
  @ApiProperty({ enum: ERROR_CLIENT_TRANSITIONS }) client_transition!: string;
  @ApiProperty({ enum: ERROR_DISCLOSURE }) disclosure!: string;
}

export class NativeOfflineJourneysRegistryQueryDto {
  @ApiPropertyOptional({ description: 'Opaque cursor: last code returned' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Matches(/^[A-Z][A-Z_.]*$/)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class NativeOfflineJourneysRegistryPageDto {
  @ApiProperty() envelope_version!: number;
  @ApiProperty({ type: [NativeOfflineJourneysRegistryEntryDto] })
  items!: NativeOfflineJourneysRegistryEntryDto[];
  @ApiProperty({ nullable: true, type: String })
  next_cursor!: string | null;
}

// ---------------------------------------------------------------- intents

const DIGEST = /^[a-f0-9]{64}$/;

export class NativeOfflineJourneysRegisterIntentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client-minted durable intent id',
  })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ description: 'Catalogue operation (LB-09 assigned)' })
  @IsString()
  @MaxLength(120)
  @Matches(/^[a-z][a-z0-9_.-]*$/)
  catalogue_operation_id!: string;

  @ApiProperty({ format: 'uuid', description: 'ADR-006 leaf school' })
  @IsUUID('4')
  organization_id!: string;

  @ApiProperty({ description: 'SHA-256 hex of the canonical operation body' })
  @IsString()
  @Matches(DIGEST)
  request_digest!: string;
}

export class NativeOfflineJourneysIntentScopeQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  organization_id!: string;
}

export const NATIVE_OFFLINE_INTENT_STATES = [
  'received',
  'committed',
  'indeterminate',
  'failed',
] as const;

export class NativeOfflineJourneysIntentStatusDto {
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() catalogue_operation_id!: string;
  @ApiProperty({ enum: NATIVE_OFFLINE_INTENT_STATES }) state!: string;
  @ApiProperty({ type: [String], description: 'Server-issued effect ids' })
  effect_ids!: string[];
  @ApiProperty({ format: 'uuid' }) reconciliation_id!: string;
  @ApiProperty() updated_at!: string;
}
