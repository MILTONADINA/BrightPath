import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Closed resolution vocabulary for boarding reconciliation items (O-06-2,
 * DECIDED-PENDING-EVIDENCE 2026-10-09). Adding a value needs the school
 * safeguarding lead's signed policy (LB-07) and a migration that widens the
 * database CHECK. ESCALATED_TO_PHYSICAL_PROCEDURE hands the case to the
 * physical procedure and leaves the item visible; the two CONFIRMED values
 * close it. No value closes an incident, health or leave workflow.
 */
export const BOARDING_RECONCILIATION_RESOLUTION = {
  CONFIRMED_PRESENT: 'CONFIRMED_PRESENT',
  CONFIRMED_ELSEWHERE_BY_PROCEDURE: 'CONFIRMED_ELSEWHERE_BY_PROCEDURE',
  ESCALATED_TO_PHYSICAL_PROCEDURE: 'ESCALATED_TO_PHYSICAL_PROCEDURE',
} as const;

export type BoardingReconciliationResolution =
  (typeof BOARDING_RECONCILIATION_RESOLUTION)[keyof typeof BOARDING_RECONCILIATION_RESOLUTION];

export const BOARDING_RECONCILIATION_RESOLUTIONS: readonly BoardingReconciliationResolution[] =
  Object.values(BOARDING_RECONCILIATION_RESOLUTION);

/** Whether a resolution closes the item (escalation keeps it listed). */
export function resolutionClosesItem(
  resolution: BoardingReconciliationResolution,
): boolean {
  return (
    resolution !==
    BOARDING_RECONCILIATION_RESOLUTION.ESCALATED_TO_PHYSICAL_PROCEDURE
  );
}

/**
 * POST /boarding/reconciliation-items/{id}/resolve (BP-BOARDING-OCCUPANCY-001,
 * BP-BOARDING-RETURN-001). Appends one resolution fact; the observations are
 * never edited or deleted.
 */
export class BoardingResolveReconciliationDto {
  @ApiProperty({
    description: 'Resolution from the closed set',
    enum: [...BOARDING_RECONCILIATION_RESOLUTIONS],
  })
  @IsIn(
    BOARDING_RECONCILIATION_RESOLUTIONS as BoardingReconciliationResolution[],
  )
  resolution!: BoardingReconciliationResolution;

  @ApiProperty({
    description:
      'Why the item is resolved this way. Shown only to holders of the welfare-read capability.',
    maxLength: 1000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;

  @ApiProperty({
    description:
      'The item version the resolver saw (0 when no resolution exists yet); a mismatch is STALE_VERSION',
    minimum: 0,
    maximum: 10000,
  })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10000)
  base_version!: number;

  @ApiProperty({
    description: 'Client intent id: one resolution effect per intent',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

/** The stored resolution fact returned by the resolve route. */
export class BoardingReconciliationResolutionFactDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid', description: 'Reconciliation item id' })
  item_id!: string;

  @ApiProperty({
    enum: ['OCCUPANCY_OBSERVATION', 'RETURN_DISCREPANCY', 'OVERDUE_RETURN'],
  })
  item_source!: string;

  @ApiProperty({
    description: 'Item version after this resolution',
    minimum: 1,
  })
  version!: number;

  @ApiProperty({ enum: [...BOARDING_RECONCILIATION_RESOLUTIONS] })
  resolution!: string;

  @ApiProperty({
    description: 'True when the item is no longer listed as open',
  })
  closes_item!: boolean;

  @ApiProperty({ format: 'uuid' })
  resolved_by!: string;

  @ApiProperty({ format: 'date-time' })
  resolved_at!: Date;

  @ApiProperty({ format: 'uuid' })
  intent_id!: string;
}
