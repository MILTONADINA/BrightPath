import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  ValidateIf,
} from 'class-validator';
import { TYPED_OPERATION_STATES } from '../../common/graph-typed-offline-policy-helper';

/** Exact catalogue identity form; never a table name, route or prefix. */
/** Same form the catalogue validator requires (release-operation-catalogue.helper.ts). */
export const TYPED_OFFLINE_OPERATION_ID_PATTERN =
  /^[a-z][a-z0-9]*(\.[a-z0-9_-]+){2,}$/;
const VERSION_PATTERN = /^[A-Za-z0-9._:+-]+$/;

export const TYPED_OFFLINE_RECOVERY_MODES = [
  'RETRY_SAME_INTENT',
  'RECONCILE',
  'EXPORT_OR_PURGE',
] as const;

/**
 * Feature 39 FR-003: one generated, allowlisted typed operation record.
 *
 * The global ValidationPipe runs with forbidNonWhitelisted, so a top-level
 * generic field (`table`, `url`, `method`, `headers`, ...) is refused before
 * the handler runs; generic markers inside `payload` are refused by
 * validateTypedOperationRecord. There is no tenant field: the tenant comes
 * from the validated session, and `school_id` is checked against the
 * caller's authorized school scope and tenant (foreign school -> 404).
 */
export class TypedOfflineOperationIntakeDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Stable client intent id; never reused for different content.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    example: 'attendance.session.commit',
    maxLength: 160,
    pattern: '^[a-z][a-z0-9]*(\\.[a-z0-9_-]+){2,}$',
    description: 'Immutable catalogue_operation_id.',
  })
  @IsString()
  @Length(3, 160)
  @Matches(TYPED_OFFLINE_OPERATION_ID_PATTERN)
  catalogue_operation_id!: string;

  @ApiProperty({
    maxLength: 200,
    description:
      'Bound idempotency key: `<catalogue_operation_id>:<intent_id>`. Must equal the Idempotency-Key header.',
  })
  @IsString()
  @Length(1, 200)
  idempotency_key!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'Leaf school the operation acts in; must be inside the caller scope.',
  })
  @IsUUID()
  school_id!: string;

  @ApiProperty({
    maxLength: 64,
    description:
      'Generated client operation schema version that authored the record.',
  })
  @IsString()
  @Length(1, 64)
  @Matches(VERSION_PATTERN)
  authored_version!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    maxLength: 64,
    description: 'Server version the intent was based on; null for a create.',
  })
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @Length(1, 64)
  @Matches(VERSION_PATTERN)
  base_version!: string | null;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
    description:
      'Dependency id -> version the intent depends on (max 32 entries, string values).',
  })
  @IsObject()
  dependency_versions!: Record<string, string>;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description:
      'Minimum validated payload: exactly the keys the operation allowlist declares.',
  })
  @IsObject()
  payload!: Record<string, unknown>;

  @ApiProperty({
    enum: TYPED_OPERATION_STATES,
    description: 'Client lifecycle state of the record when sent.',
  })
  @IsIn(TYPED_OPERATION_STATES as unknown as string[])
  state!: (typeof TYPED_OPERATION_STATES)[number];

  @ApiProperty({ enum: TYPED_OFFLINE_RECOVERY_MODES })
  @IsIn(TYPED_OFFLINE_RECOVERY_MODES as unknown as string[])
  recovery!: (typeof TYPED_OFFLINE_RECOVERY_MODES)[number];

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Original effect id when the client resolves an already-initiated effect; must match the server record.',
  })
  @IsOptional()
  @IsUUID()
  reconcile_effect_id?: string;
}

export const TYPED_OFFLINE_OUTCOMES = ['APPLIED', 'RECONCILED'] as const;

/** Feature 39 FR-003/FR-009 intake result. */
export class TypedOfflineOperationResultDto {
  @ApiProperty({ format: 'uuid' })
  intent_id!: string;

  @ApiProperty()
  catalogue_operation_id!: string;

  @ApiProperty({
    enum: TYPED_OFFLINE_OUTCOMES,
    description:
      'APPLIED: new effect; RECONCILED: existing effect resolved, no new effect.',
  })
  outcome!: (typeof TYPED_OFFLINE_OUTCOMES)[number];

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Effect the server committed or reconciled.',
  })
  effect_id!: string | null;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    description: 'Operation-defined projection.',
  })
  result!: Record<string, unknown> | null;
}
