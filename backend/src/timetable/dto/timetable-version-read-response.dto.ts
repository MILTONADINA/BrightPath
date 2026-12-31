import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TimetableVersionListPageMetaDto } from './timetable-version-list.dto';

/**
 * Response shapes of the versioned-timetable deliveries, learner projection
 * and utilization reads (INV-CONTRACT-023). Each class mirrors the exact
 * object its service returns (named on each class); the per-controller
 * `*.response-shape.spec.ts` proves the property sets match.
 */

/** One `timetable_deliveries` row as `TimetableVersionPublishService.deliveries` selects it. */
export class TimetableDeliveryStateDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) recipient_id!: string;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: 'integer' }) attempt_count!: number;
  @ApiProperty({ type: String, nullable: true })
  last_failure_code!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
}

export class TimetableDeliveryPageDto {
  @ApiProperty({
    enum: ['LIVE_KEYSET'],
    description:
      'Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim',
  })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [TimetableDeliveryStateDto] })
  data!: TimetableDeliveryStateDto[];
  @ApiProperty({ type: TimetableVersionListPageMetaDto })
  meta!: TimetableVersionListPageMetaDto;
}

/** The published version a learner projection was read from. */
export class TimetableProjectionVersionDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: 'integer', nullable: true }) version_no!: number | null;
  @ApiProperty({ type: String }) school_timezone!: string;
}

/** `projectionConflicts` (timetable-version-projection.helper.ts). */
export class TimetableProjectionConflictDto {
  @ApiProperty({
    type: String,
    enum: ['allocation_policy', 'policy_version', 'section_version'],
  })
  kind!: string;
  @ApiProperty({
    type: String,
    nullable: true,
    required: false,
    description:
      'Policy conflicts only: the policy the version was published under',
  })
  published_policy_version_id?: string | null;
  @ApiProperty({
    type: String,
    format: 'uuid',
    required: false,
    description: 'Policy conflicts only: the policy now in force',
  })
  current_policy_version_id?: string;
}

/** `toSlotView` (timetable-version-view.helper.ts), plus `flagClashes` flags. */
export class TimetableProjectionSlotDto {
  @ApiProperty({ type: 'integer' }) slot_no!: number;
  @ApiProperty({ type: String, format: 'uuid' }) class_section_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) subject_id!: string;
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 7 }) local_day!: number;
  @ApiProperty({ type: String, example: '08:00' }) local_start!: string;
  @ApiProperty({ type: String, example: '08:40' }) local_end!: string;
  @ApiProperty({ type: String, format: 'date' }) local_date_from!: string;
  @ApiProperty({ type: String, format: 'date' }) local_date_to!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  room_id!: string | null;
  @ApiProperty({ type: [String], format: 'uuid' }) staff_ids!: string[];
  @ApiProperty({ type: Boolean }) dst_affected!: boolean;
  @ApiProperty({
    type: Boolean,
    required: false,
    description: 'personal_registration only: overlaps another learner slot',
  })
  clash?: boolean;
  @ApiProperty({
    type: Boolean,
    required: false,
    description:
      'personal_registration only: every overlap is a recorded exception',
  })
  clash_excepted?: boolean;
}

/** `TimetableVersionProjectionService.project`. */
export class TimetableStudentProjectionDto {
  @ApiProperty({ type: String }) allocation_model!: string;
  @ApiProperty({ type: TimetableProjectionVersionDto })
  version!: TimetableProjectionVersionDto;
  @ApiProperty({ type: Boolean }) retained!: boolean;
  @ApiPropertyOptional({
    type: String,
    description: 'Set when a registered offering has no section mapped',
  })
  section_notice?: string;
  @ApiProperty({ type: [TimetableProjectionConflictDto] })
  version_conflicts!: TimetableProjectionConflictDto[];
  @ApiProperty({ type: [TimetableProjectionSlotDto] })
  slots!: TimetableProjectionSlotDto[];
}

export class TimetableUtilizationScopeDto {
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) period_id!: string;
}

export class TimetableUtilizationIntervalDto {
  @ApiProperty({ type: String, format: 'date' }) from!: string;
  @ApiProperty({ type: String, format: 'date' }) to!: string;
  @ApiProperty({ type: String }) timezone!: string;
}

export class TimetableUtilizationSourcesDto {
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  published_version_id!: string | null;
  @ApiProperty({ type: 'integer', nullable: true })
  published_version_no!: number | null;
  @ApiProperty({ type: String, nullable: true })
  published_policy_version_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  current_policy_version_id!: string | null;
  @ApiProperty({ type: 'integer', nullable: true })
  pointer_version!: number | null;
}

export class TimetableUtilizationCompletenessDto {
  @ApiProperty({ type: Boolean }) complete!: boolean;
  @ApiProperty({
    type: String,
    isArray: true,
    enum: [
      'no_published_version',
      'policy_missing',
      'stale_policy_source',
      'interval_outside_period',
      'withdrawal_scheduled',
    ],
  })
  reasons!: string[];
}

export class TimetableUtilizationTotalDto {
  @ApiProperty({ type: String }) resource_kind!: string;
  @ApiProperty({ type: 'integer' }) resources!: number;
  @ApiProperty({ type: 'integer' }) reserved_minutes!: number;
}

/** `TimetableVersionUtilizationService.report`. */
export class TimetableUtilizationReportDto {
  @ApiProperty({ type: TimetableUtilizationScopeDto })
  scope!: TimetableUtilizationScopeDto;
  @ApiProperty({ type: TimetableUtilizationIntervalDto })
  interval!: TimetableUtilizationIntervalDto;
  @ApiProperty({ type: TimetableUtilizationSourcesDto })
  source_versions!: TimetableUtilizationSourcesDto;
  @ApiProperty({ type: TimetableUtilizationCompletenessDto })
  completeness!: TimetableUtilizationCompletenessDto;
  @ApiProperty({ type: [TimetableUtilizationTotalDto] })
  totals!: TimetableUtilizationTotalDto[];
}
