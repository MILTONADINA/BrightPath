import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, Length } from 'class-validator';

/**
 * feature-16 FR-014: the remedies a restoration reconciles separately. Each kind is its
 * own work item. An access remedy never recreates a revoked grant (a separate human
 * grant is required); a payroll remedy records intent only and moves no pay.
 */
export const EMPLOYMENT_RESTORATION_REMEDY_KINDS = [
  'employment',
  'access',
  'custody',
  'payroll',
] as const;
export type EmploymentRestorationRemedyKind =
  (typeof EMPLOYMENT_RESTORATION_REMEDY_KINDS)[number];

export const EMPLOYMENT_RESTORATION_REMEDY_STATUSES = [
  'pending',
  'reconciled',
] as const;
export type EmploymentRestorationRemedyStatus =
  (typeof EMPLOYMENT_RESTORATION_REMEDY_STATUSES)[number];

/** Reconcile one remedy of a restoration (feature-16 FR-014). */
export class EmploymentRestorationRemedyReconcileDto {
  @ApiProperty({
    description:
      'Client-generated intent id; a replay returns the same reconciled remedy',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description:
      'Why the remedy is reconciled (for example the reference of the separate grant); stored on the remedy only, never logged or audited',
    minLength: 1,
    maxLength: 500,
  })
  @IsString()
  @Length(1, 500)
  reason!: string;
}

/** One remedy row of a restoration. */
export class EmploymentRestorationRemedyRecordDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  restoration_id!: string;

  @ApiProperty({ enum: EMPLOYMENT_RESTORATION_REMEDY_KINDS })
  kind!: EmploymentRestorationRemedyKind;

  @ApiProperty({ enum: EMPLOYMENT_RESTORATION_REMEDY_STATUSES })
  status!: EmploymentRestorationRemedyStatus;

  @ApiProperty({ type: String, nullable: true, maxLength: 500 })
  reason!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  reconciled_by!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  reconciled_at!: Date | null;

  @ApiProperty({
    description:
      'True for an access remedy: no grant was recreated; a separate, authorized human grant is required',
  })
  requires_separate_grant!: boolean;
}
