import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Every outcome of one cleanup reconciliation (FR-008). Only `PURGED` and
 * `PURGED_ALREADY_ABSENT` mean the bytes are verified gone; every other
 * outcome leaves the object row exactly as it was.
 */
export const FILE_CLEANUP_OUTCOMES = [
  'NOTHING_DUE',
  'CLAIM_LOST',
  'PURGED',
  'PURGED_ALREADY_ABSENT',
  'BLOCKED_REFERENCE',
  'BLOCKED_HOLD',
  'STATE_CHANGED',
  'UNSAFE_PATH',
  'SHARED_PATH',
  'PROVIDER_FAILED',
  'INDETERMINATE',
  'RESTORE_REVIEW',
] as const;

export type FileCleanupOutcome = (typeof FILE_CLEANUP_OUTCOMES)[number];

/** 200 response of POST /internal/files/cleanup. Never carries a path. */
export class DurableProcessCleanupResultDto {
  @ApiProperty({
    description: 'Objects reconciled this run (0 or 1: one object per run)',
  })
  reconciled!: number;

  @ApiProperty({ enum: FILE_CLEANUP_OUTCOMES })
  outcome!: FileCleanupOutcome;

  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  object_id!: string | null;

  @ApiProperty({
    description: 'Stale claims whose response was lost, marked INDETERMINATE',
  })
  recovered_stale_claims!: number;
}
