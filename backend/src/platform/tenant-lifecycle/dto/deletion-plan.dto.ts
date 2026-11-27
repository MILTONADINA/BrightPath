import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, Matches } from 'class-validator';
import { LIFECYCLE_INTENT_PATTERN } from './slug-claim.dto';

/** Every store class FR-019 requires the plan to inventory. */
export const DELETION_STORES = [
  'auth',
  'database',
  'storage',
  'search',
  'event',
  'job',
  'cache',
  'device',
  'provider',
  'backup',
] as const;
export type DeletionStore = (typeof DELETION_STORES)[number];

/** Planned disposition, in precedence order: hold > immutable history > policy. */
export const DELETION_PLANNED_ACTIONS = [
  'retain_legal_hold',
  'retain_immutable_history',
  'retain_no_policy',
  'retain_policy',
  'purge',
] as const;
export type DeletionPlannedAction = (typeof DELETION_PLANNED_ACTIONS)[number];

/** Per-store outcome. Retained items are terminal; purge items move through execution. */
export const DELETION_ITEM_OUTCOMES = [
  'not_started',
  'retained',
  'held',
  'purged',
  'failed',
  'indeterminate',
] as const;
export type DeletionItemOutcome = (typeof DELETION_ITEM_OUTCOMES)[number];

export const DELETION_PLAN_STATES = [
  'dry_run',
  'executing',
  'partial',
  'completed',
] as const;
export type DeletionPlanState = (typeof DELETION_PLAN_STATES)[number];

/**
 * BP-TENANT-DELETE-001: create a dry-run deletion plan. Jurisdiction and data
 * classes are server-derived (tenant country, counsel policy row); there is no
 * client flag that can force, skip a hold or erase recovery or audit.
 */
export class TenancyLifecycleCreateDeletionPlanDto {
  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @Length(3, 500)
  reason!: string;

  @ApiProperty({ description: 'Stable client intent id (1-128 chars)' })
  @Matches(LIFECYCLE_INTENT_PATTERN)
  intent_id!: string;
}

/** One execution pass (resume = another pass); disabled in FIRST_SCHOOL_PORTAL_V1. */
export class TenancyLifecycleExecuteDeletionPlanDto {
  @ApiProperty({ description: 'Stable client intent id (1-128 chars)' })
  @Matches(LIFECYCLE_INTENT_PATTERN)
  intent_id!: string;
}

export class TenancyLifecycleDeletionPlanItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    description: "Counsel data class, or '*' when no policy row exists",
  })
  data_class!: string;

  @ApiProperty({ enum: DELETION_STORES })
  store!: DeletionStore;

  @ApiProperty({ enum: DELETION_PLANNED_ACTIONS })
  planned_action!: DeletionPlannedAction;

  @ApiProperty({ enum: DELETION_ITEM_OUTCOMES })
  outcome!: DeletionItemOutcome;

  @ApiProperty({ nullable: true, type: String })
  hold_ref!: string | null;

  @ApiProperty({
    nullable: true,
    type: String,
    description: 'Disclosed irreversible omission',
  })
  irreversible_omission!: string | null;

  @ApiProperty({ minimum: 0 })
  attempts!: number;
}

export class TenancyLifecycleDeletionPlanResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ description: 'ISO 3166-1 alpha-2, from the tenant record' })
  jurisdiction!: string;

  @ApiProperty({ enum: DELETION_PLAN_STATES })
  state!: DeletionPlanState;

  @ApiProperty({
    description: 'False when no counsel retention policy row exists',
  })
  purge_permitted!: boolean;

  @ApiProperty({ nullable: true, type: String })
  policy_ref!: string | null;

  @ApiProperty({ nullable: true, type: String })
  policy_version!: string | null;

  @ApiProperty({ enum: ['known', 'unknown'] })
  holds_status!: 'known' | 'unknown';

  @ApiProperty({ type: [TenancyLifecycleDeletionPlanItemDto], maxItems: 100 })
  items!: TenancyLifecycleDeletionPlanItemDto[];

  @ApiProperty({ minimum: 1 })
  version!: number;
}
