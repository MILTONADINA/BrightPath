import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { LMS_PAGE_MAX } from '../lms-discussion-unlocking.helper';

/**
 * Read contracts of sequential unlocking (FR-014, US-67.6; OQ-67-PU-1..3):
 * the caller's unlocking capabilities on the unlock-state view, the current
 * prerequisite graph version for the editor, and the retained override
 * history. Every read is scoped to one leaf school named by the caller.
 */

/** The closed unlocking capability ids a viewer may be shown as held. */
export const LMS_UNLOCKING_VIEWER_CAPABILITY_IDS = [
  'lms.unlocking.graph.write',
  'lms.unlocking.state.read',
  'lms.unlocking.override',
] as const;

export type LmsUnlockingViewerCapabilityId =
  (typeof LMS_UNLOCKING_VIEWER_CAPABILITY_IDS)[number];

export class LmsUnlockingPrerequisitesQueryDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Leaf school the graph is configured for.',
  })
  @IsUUID()
  organization_id!: string;
}

export class LmsUnlockingOverrideHistoryQueryDto {
  @ApiProperty({ format: 'uuid', description: 'Leaf school of the course.' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Only overrides recorded for this module.',
  })
  @IsOptional()
  @IsUUID()
  module_id?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: LMS_PAGE_MAX, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  // FR-015 (feature 79): a numeric literal so the DTO inventory proves the
  // page size is <= 100; equals LMS_PAGE_MAX.
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Keyset cursor: created_at of the last row of the prior page.',
  })
  @IsOptional()
  @IsDateString()
  after_created_at?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor: id of the last row of the prior page.',
  })
  @IsOptional()
  @IsUUID()
  after_id?: string;
}

export class LmsUnlockingModuleUnlockResponseDto {
  @ApiProperty({ format: 'uuid' })
  module_id!: string;

  @ApiProperty()
  unlocked!: boolean;

  @ApiProperty({
    type: [String],
    description: 'Prerequisite modules not yet authoritatively complete.',
  })
  blocked_by!: string[];
}

export class LmsUnlockingStateResponseDto {
  @ApiProperty({ format: 'uuid' })
  course_id!: string;

  @ApiProperty({ minimum: 0, description: '0 when no graph is saved.' })
  graph_version!: number;

  @ApiProperty({ type: [LmsUnlockingModuleUnlockResponseDto] })
  modules!: LmsUnlockingModuleUnlockResponseDto[];

  @ApiProperty({
    enum: LMS_UNLOCKING_VIEWER_CAPABILITY_IDS,
    isArray: true,
    description:
      'Exact unlocking capability ids the caller currently holds in this ' +
      'school; deny by default (empty when no grant source exists).',
  })
  viewer_capabilities!: LmsUnlockingViewerCapabilityId[];
}

export class LmsUnlockingEdgeResponseDto {
  @ApiProperty({ format: 'uuid', description: 'Module that is unlocked.' })
  module_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Module required first.' })
  requires_module_id!: string;
}

export class LmsUnlockingPrerequisitesResponseDto {
  @ApiProperty({ format: 'uuid' })
  course_id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({
    minimum: 0,
    description:
      'Current graph version; send it as base_version when saving (0 = none).',
  })
  graph_version!: number;

  @ApiProperty({ type: [LmsUnlockingEdgeResponseDto] })
  edges!: LmsUnlockingEdgeResponseDto[];

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Who saved the current version; null when none is saved.',
  })
  saved_by!: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'When the current version was saved; null when none.',
  })
  saved_at!: string | null;
}

export class LmsUnlockingOverrideRecordResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['prerequisite', 'completion'] })
  kind!: 'prerequisite' | 'completion';

  @ApiProperty({ format: 'uuid' })
  module_id!: string;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Learner profile (completion overrides only).',
  })
  learner_id!: string | null;

  @ApiProperty({
    minimum: 1,
    description: 'Corrected graph or completion-evidence version.',
  })
  corrected_version!: number;

  @ApiProperty({ maxLength: 500 })
  reason!: string;

  @ApiProperty({ format: 'uuid', description: 'Who recorded the override.' })
  actor_id!: string;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'The earlier override this one supersedes, if any.',
  })
  supersedes_id!: string | null;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;
}

export class LmsUnlockingOverrideCursorResponseDto {
  @ApiProperty({ format: 'date-time' })
  after_created_at!: string;

  @ApiProperty({ format: 'uuid' })
  after_id!: string;
}

export class LmsUnlockingOverrideHistoryResponseDto {
  @ApiProperty({ type: [LmsUnlockingOverrideRecordResponseDto] })
  items!: LmsUnlockingOverrideRecordResponseDto[];

  @ApiProperty({
    type: LmsUnlockingOverrideCursorResponseDto,
    nullable: true,
    description: 'Cursor of the next page; null on the last page.',
  })
  next_cursor!: LmsUnlockingOverrideCursorResponseDto | null;
}
