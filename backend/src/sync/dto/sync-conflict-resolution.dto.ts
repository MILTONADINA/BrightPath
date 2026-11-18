import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';

export const SYNC_CONFLICT_RESOLUTION_ACTIONS = [
  'KEEP_SERVER',
  'APPLY_AUTHORED',
] as const;

export type SyncConflictResolutionAction =
  (typeof SYNC_CONFLICT_RESOLUTION_ACTIONS)[number];

/**
 * POST /sync/conflicts/:conflictId/resolution body (FR-021). Names the conflict
 * version it resolves, so a stale or concurrent resolver is refused with 409
 * instead of overwriting another resolution. No table, tenant or credential
 * field is accepted (DTOs reject unknown properties).
 */
export class SyncConflictResolutionDto {
  @ApiProperty({
    minimum: 1,
    maximum: 2147483647,
    description:
      'The conflict version this resolution resolves (compare-and-set)',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  resolution_version!: number;

  @ApiProperty({
    format: 'uuid',
    description: 'Stable intent identity of this resolution',
  })
  @IsUUID('all')
  intent_id!: string;

  @ApiProperty({
    description: 'Durable idempotency key bound to the resolution intent',
    minLength: 8,
    maxLength: 128,
  })
  @IsString()
  @Matches(/^[A-Za-z0-9._:-]{8,128}$/)
  idempotency_key!: string;

  @ApiProperty({
    enum: SYNC_CONFLICT_RESOLUTION_ACTIONS,
    description:
      'KEEP_SERVER retains the server version; APPLY_AUTHORED re-applies the authored version through the domain operation under current authority. Both versions stay retained either way; a resolution never publishes a grade.',
  })
  @IsIn(SYNC_CONFLICT_RESOLUTION_ACTIONS)
  action!: SyncConflictResolutionAction;
}

export class SyncConflictParamsDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all')
  conflictId!: string;
}
