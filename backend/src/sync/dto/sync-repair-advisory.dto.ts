import { ApiProperty } from '@nestjs/swagger';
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

export const SYNC_REPAIR_KINDS = [
  'CORRUPTION',
  'KEY_LOSS',
  'MIGRATION_FAILURE',
  'LOGOUT_RESET',
  'CUSTODY_CHANGE',
  'USER_RESET',
] as const;

export type SyncRepairKind = (typeof SYNC_REPAIR_KINDS)[number];

/**
 * POST /sync/repair-advisories body (US-57.6). The principal and tenant come
 * from the verified session, never from here; DTOs reject unknown properties,
 * `table`, `tenant_id` and any credential field.
 */
export class SyncRepairAdvisoryDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Stable client intent identity of this repair',
  })
  @IsUUID('all')
  intent_id!: string;

  @ApiProperty({ minLength: 8, maxLength: 128 })
  @IsString()
  @Matches(/^[A-Za-z0-9._:-]{8,128}$/)
  idempotency_key!: string;

  @ApiProperty({ enum: SYNC_REPAIR_KINDS })
  @IsIn(SYNC_REPAIR_KINDS)
  repair_kind!: SyncRepairKind;

  @ApiProperty({
    minimum: 0,
    maximum: 1000000,
    description:
      'Unsynced intents the client disclosed to the user before the reset',
  })
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  unsynced_count!: number;

  @ApiProperty({
    minLength: 1,
    maxLength: 500,
    description:
      'The recovery point the client disclosed. The server records it; it never claims recovery of lost device bytes.',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  disclosed_rpo!: string;
}
