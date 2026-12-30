import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

/**
 * feature-92 FR-015 / FR-017: the case kinds an operator may record against a
 * placement. `duplicate_sync` is in the catalogue but is never opened by hand:
 * the sync operation itself answers it (same version or an explicit conflict).
 */
export const PLACEMENT_CASE_OPEN_KINDS = [
  'employer_outage',
  'changed_supervisor',
  'unsafe_placement',
  'disputed_entry',
  'device_loss',
  'early_termination',
] as const;
export type PlacementCaseOpenKind = (typeof PLACEMENT_CASE_OPEN_KINDS)[number];

export const PLACEMENT_CASE_ROUTES = [
  'emergency',
  'transfer',
  'review',
  'explicit_incomplete',
  'truthful_loss',
] as const;
export type PlacementCaseRouteKind = (typeof PLACEMENT_CASE_ROUTES)[number];

export const PLACEMENT_CASE_STATES = ['open', 'routed', 'closed'] as const;
export type PlacementCaseState = (typeof PLACEMENT_CASE_STATES)[number];

/** POST /tvet/attachments/:id/cases body. */
export class PlacementCaseOpenDto {
  @ApiProperty({ maxLength: 128, example: 'intent-placement-case-01' })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({ enum: PLACEMENT_CASE_OPEN_KINDS })
  @IsIn(PLACEMENT_CASE_OPEN_KINDS)
  kind!: PlacementCaseOpenKind;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description:
      'The placement version the operator read; a stale value is refused with WORKFLOW.VERSION.STALE',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({
    format: 'uuid',
    description:
      'The human owner of the case: staff of the placement school. Every case has one; automation never owns a case.',
  })
  @IsUUID()
  owner_id!: string;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @Length(1, 1000)
  reason!: string;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'disputed_entry: the open dispute id; changed_supervisor: the current supervisor assignment id. Not accepted for other kinds.',
  })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsUUID()
  subject_id?: string | null;

  @ApiPropertyOptional({
    minimum: 0,
    maximum: 100000,
    nullable: true,
    description:
      'device_loss only: the number of entries the learner declares were never synced. A declared count, stored as a claim; nothing is reconstructed from it.',
  })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsInt()
  @Min(0)
  @Max(100000)
  declared_unsynced_count?: number | null;
}

/** POST /tvet/placement-cases/:caseId/routes body. */
export class PlacementCaseRouteDto {
  @ApiProperty({ maxLength: 128, example: 'intent-placement-case-route-01' })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description:
      'The case version the decider read; a stale value is refused with WORKFLOW.VERSION.STALE',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_case_version!: number;

  @ApiProperty({
    enum: PLACEMENT_CASE_ROUTES,
    description:
      "The human-chosen recovery route; it must be one of the case kind's catalogue routes",
  })
  @IsIn(PLACEMENT_CASE_ROUTES)
  route!: PlacementCaseRouteKind;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @Length(1, 1000)
  reason!: string;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'explicit_incomplete only: the recorded incomplete or terminated FR-012 outcome of this placement',
  })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsUUID()
  outcome_id?: string | null;

  @ApiPropertyOptional({
    default: false,
    description:
      'review only: close the case with this review. An unsafe_placement case closes only through explicit_incomplete.',
  })
  @IsOptional()
  @IsBoolean()
  close?: boolean;
}

/** GET /tvet/attachments/:id/cases query. */
export class PlacementCaseListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor: the last case id of the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class PlacementCaseRouteResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) case_id!: string;
  @ApiProperty({ enum: PLACEMENT_CASE_ROUTES }) route!: PlacementCaseRouteKind;
  @ApiProperty() base_case_version!: number;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  outcome_id!: string | null;
  @ApiProperty() closes_case!: boolean;
  @ApiProperty({ format: 'uuid' }) decided_by!: string;
  @ApiProperty() intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class PlacementCaseResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) placement_id!: string;
  @ApiProperty({ enum: PLACEMENT_CASE_OPEN_KINDS })
  kind!: PlacementCaseOpenKind;
  @ApiProperty({ enum: PLACEMENT_CASE_STATES }) state!: PlacementCaseState;
  @ApiProperty() case_version!: number;
  @ApiProperty({ format: 'uuid' }) owner_id!: string;
  @ApiProperty() placement_base_version!: number;
  @ApiProperty() placement_status_at_open!: string;
  @ApiProperty({
    description: 'True when opening this case suspended the placement',
  })
  suspended_placement!: boolean;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  subject_id!: string | null;
  @ApiProperty({ nullable: true, type: Number })
  declared_unsynced_count!: number | null;
  @ApiProperty({
    nullable: true,
    type: Number,
    description:
      'device_loss only: log entries the server already held when the loss was recorded; only these count as evidence',
  })
  synced_entry_count!: number | null;
  @ApiProperty() reason!: string;
  @ApiProperty() intent_id!: string;
  @ApiProperty({ format: 'uuid' }) opened_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: Date;
  @ApiPropertyOptional({ type: [PlacementCaseRouteResponseDto] })
  routes?: PlacementCaseRouteResponseDto[];
}

export class PlacementCaseListResponseDto {
  @ApiProperty({ type: [PlacementCaseResponseDto] })
  data!: PlacementCaseResponseDto[];
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  next_cursor!: string | null;
}

export class PlacementCaseCatalogueEntryDto {
  @ApiProperty() kind!: string;
  @ApiProperty() authoritative!: string;
  @ApiProperty({ nullable: true, type: String }) denialCode!: string | null;
  @ApiProperty() signal!: string;
  @ApiProperty() containment!: string;
  @ApiProperty({ enum: PLACEMENT_CASE_ROUTES, isArray: true })
  recoveryRoutes!: PlacementCaseRouteKind[];
}
