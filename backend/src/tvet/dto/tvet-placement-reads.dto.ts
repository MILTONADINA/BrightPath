import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import {
  PLACEMENT_EVIDENCE_CLASSES,
  PLACEMENT_SUBJECT_KINDS,
  PlacementEvidenceClass,
  PlacementSubjectKind,
} from '../tvet-placement-evidence.helper';
import {
  PLACEMENT_OUTCOME_KINDS,
  PlacementOutcomeKind,
} from './placement-outcome.dto';

/**
 * feature-92 FR-002 / FR-012 / FR-013 read contracts (portal placement detail,
 * leftovers OQ-92-PD-1, OQ-92-PD-5, OQ-92-PD-6).
 */

/** Checklist status. `expiring` is omitted: no requirement defines a notice window. */
export const TVET_PLACEMENT_EVIDENCE_STATUSES = [
  'current',
  'expired',
  'missing',
] as const;
export type TvetPlacementEvidenceStatus =
  (typeof TVET_PLACEMENT_EVIDENCE_STATUSES)[number];

/** The evaluator's own gap reason, passed through unchanged. */
export const TVET_PLACEMENT_EVIDENCE_GAP_REASONS = [
  'missing',
  'expired',
  'not_yet_valid',
  'no_site_linked',
] as const;
export type TvetPlacementEvidenceGapReason =
  (typeof TVET_PLACEMENT_EVIDENCE_GAP_REASONS)[number];

export const TVET_PLACEMENT_READS_DEFAULT_PAGE = 25;
export const TVET_PLACEMENT_READS_MAX_PAGE = 100;

/** Keyset page query shared by the outcome and appeal lists (newest first). */
export class TvetPlacementReadsPageQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: TVET_PLACEMENT_READS_MAX_PAGE,
    default: TVET_PLACEMENT_READS_DEFAULT_PAGE,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  // FR-015 (feature 79): a numeric literal so the DTO inventory proves the
  // page size is <= 100; equals TVET_PLACEMENT_READS_MAX_PAGE.
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor: the last row id of the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class TvetPlacementEvidenceItemDto {
  @ApiProperty({ enum: PLACEMENT_SUBJECT_KINDS })
  subject_kind!: PlacementSubjectKind;

  @ApiProperty({ enum: PLACEMENT_EVIDENCE_CLASSES })
  evidence_class!: PlacementEvidenceClass;

  @ApiProperty({
    enum: TVET_PLACEMENT_EVIDENCE_STATUSES,
    description:
      'current, expired, or missing (absent, not yet valid, or no site linked: each blocks as if absent)',
  })
  status!: TvetPlacementEvidenceStatus;

  @ApiProperty({
    enum: TVET_PLACEMENT_EVIDENCE_GAP_REASONS,
    nullable: true,
    type: String,
    description: 'The approval/start evaluator reason; null when current',
  })
  gap_reason!: TvetPlacementEvidenceGapReason | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Version of the latest record for this subject and class',
  })
  version!: number | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  owner_user_id!: string | null;

  @ApiProperty({ type: String, nullable: true })
  owner_role!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  valid_from!: Date | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  valid_until!: Date | null;
}

export class TvetPlacementEvidenceGapsResponseDto {
  @ApiProperty({ format: 'uuid' })
  placement_id!: string;

  @ApiProperty({
    description:
      'False when no published requirement record applies: no evidence is required and items is empty',
  })
  required!: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  evaluated_at!: Date;

  @ApiProperty({ minimum: 0 })
  blocking_count!: number;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'integer' },
    description:
      '`subject_kind.evidence_class` -> current version; the snapshot approval accepts as evidence_versions',
  })
  versions!: Record<string, number>;

  @ApiProperty({ type: [TvetPlacementEvidenceItemDto] })
  items!: TvetPlacementEvidenceItemDto[];
}

export class TvetPlacementOutcomeEvidenceRefDto {
  @ApiProperty({ enum: ['log_entry', 'assessment_component'] })
  kind!: 'log_entry' | 'assessment_component';

  @ApiProperty({ format: 'uuid' })
  id!: string;
}

export class TvetPlacementOutcomeItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) placement_id!: string;
  @ApiProperty({ enum: PLACEMENT_OUTCOME_KINDS })
  outcome_kind!: PlacementOutcomeKind;
  @ApiProperty() base_version!: number;
  @ApiProperty() reason!: string;
  @ApiProperty({ type: [TvetPlacementOutcomeEvidenceRefDto] })
  evidence_refs!: TvetPlacementOutcomeEvidenceRefDto[];
  @ApiProperty({ type: Number, nullable: true }) schema_version!: number | null;
  @ApiProperty({ format: 'uuid' }) decided_by!: string;
  @ApiProperty() intent_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class TvetPlacementOutcomeListResponseDto {
  @ApiProperty({ type: [TvetPlacementOutcomeItemDto] })
  data!: TvetPlacementOutcomeItemDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

export class TvetPlacementResultAppealItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) placement_id!: string;
  @ApiProperty({ format: 'uuid' }) result_version_id!: string;
  @ApiProperty() grounds!: string;
  @ApiProperty({ format: 'uuid' }) opened_by!: string;
  @ApiProperty() intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;

  @ApiProperty({
    description: 'Open while no result version names this appeal',
  })
  pending!: boolean;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'The superseding result version that resolved this appeal',
  })
  resolved_by_version_id!: string | null;
}

export class TvetPlacementResultAppealListResponseDto {
  @ApiProperty({ type: [TvetPlacementResultAppealItemDto] })
  data!: TvetPlacementResultAppealItemDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}
