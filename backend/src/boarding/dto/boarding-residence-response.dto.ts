import { ApiProperty } from '@nestjs/swagger';
import { PHYSICAL_STATE } from '../boarding-physical-state.helper';
import { BoardingPlacementListMetaDto } from './placement-list.dto';

/**
 * Response shapes of the boarding dormitory, occupancy, placement, roll-call
 * and welfare routes (INV-CONTRACT-023). Each class mirrors the exact object
 * its helper returns (named on each class). `@db.Date` columns returned as a
 * Prisma Date are sent at midnight UTC as an ISO date-time; values the helper
 * slices to `YYYY-MM-DD` are `format: 'date'`.
 */

/** `counts` of `getDormitoryDashboard` (boarding-dormitory-dashboard.helper.ts). */
export class BoardingDormitoryDashboardCountsView {
  @ApiProperty({ type: 'integer' }) capacity!: number;
  @ApiProperty({ type: 'integer' }) rooms!: number;
  @ApiProperty({ type: 'integer' }) placements!: number;
  @ApiProperty({ type: 'integer' }) pending_leave_requests!: number;
  @ApiProperty({ type: 'integer' }) leave_not_returned!: number;
  @ApiProperty({ type: 'integer' }) overdue_not_arrived!: number;
}

/** `physical_state_counts` of `getDormitoryDashboard`. */
export class BoardingPhysicalStateCountsView {
  @ApiProperty({ type: 'integer' }) NOT_RECORDED!: number;
}

/** `getDormitoryDashboard`: counts and statuses only. */
export class BoardingDormitoryDashboardView {
  @ApiProperty({ type: String, format: 'uuid' }) dormitory_id!: string;
  @ApiProperty({ type: String }) name!: string;
  @ApiProperty({ type: String }) notice!: string;
  @ApiProperty({ type: BoardingDormitoryDashboardCountsView })
  counts!: BoardingDormitoryDashboardCountsView;
  @ApiProperty({ type: BoardingPhysicalStateCountsView })
  physical_state_counts!: BoardingPhysicalStateCountsView;
}

/** The boarding_occupancy_observations row `recordOccupancy` writes or replays. */
export class BoardingOccupancyObservationView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) student_id!: string;
  @ApiProperty({ type: String }) location!: string;
  @ApiProperty({ type: String }) physical_state!: string;
  @ApiProperty({ type: String, format: 'date-time' }) observed_at!: string;
  @ApiProperty({ type: String, format: 'uuid' }) observed_by!: string;
  @ApiProperty({ type: Boolean }) uncertain!: boolean;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) effect_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** One `listDormitoryOccupancy` row (boarding-occupancy-list.helper.ts). */
export class BoardingOccupancyEntryView {
  @ApiProperty({ type: String, format: 'uuid' }) bed_allocation_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) learner_id!: string;
  @ApiProperty({ type: String, enum: Object.values(PHYSICAL_STATE) })
  physical_state!: string;
  @ApiProperty({ type: String, nullable: true }) location!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  observed_at!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  observed_by!: string | null;
}

/** `listDormitoryOccupancy`: `boardingPage` with projected rows. */
export class BoardingOccupancyPageView {
  @ApiProperty({ type: Boolean }) success!: boolean;
  @ApiProperty({ type: [BoardingOccupancyEntryView] })
  data!: BoardingOccupancyEntryView[];
  @ApiProperty({ type: BoardingPlacementListMetaDto })
  meta!: BoardingPlacementListMetaDto;
}

/** The boarding_placement_policy_versions row `configurePlacementPolicy` writes or replays. */
export class BoardingPlacementPolicyVersionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: Boolean }) inclusive_placement_review!: boolean;
  @ApiProperty({ type: Boolean }) safeguarding_review_required!: boolean;
  @ApiProperty({ type: String, format: 'uuid' }) configured_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** The whole bed_allocations row `allocateBed` writes or replays and `endBedAllocation` reads back. */
export class BoardingBedAllocationView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) dormitory_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) dormitory_room_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) student_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) academic_year_id!: string;
  @ApiProperty({ type: String, nullable: true }) bed_number!: string | null;
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Date-only column, sent at midnight UTC',
  })
  allocation_date!: string;
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Date-only column, sent at midnight UTC',
  })
  deallocation_date!: string | null;
  @ApiProperty({ type: String, nullable: true }) status!: string | null;
  @ApiProperty({ type: String, nullable: true }) notes!: string | null;
  @ApiProperty({ type: String, nullable: true })
  placement_reason!: string | null;
  @ApiProperty({ type: 'integer', nullable: true })
  placement_policy_version!: number | null;
  @ApiProperty({ type: String, nullable: true })
  safeguarding_review_note!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  intent_id!: string | null;
  @ApiProperty({ type: String, nullable: true }) effect_digest!: string | null;
  @ApiProperty({ type: String, nullable: true })
  effect_cardinality!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  allocated_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
}

/** `openRollCall` and `getRollCall().roll_call` (boarding-roll-call.helper.ts). */
export class BoardingRollCallView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) dormitory_id!: string;
  @ApiProperty({ type: String, format: 'date' }) roll_date!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
}

/** `submitRollCall`: only an applied submission is returned (STALE is a 409). */
export class BoardingRollCallSubmissionResultView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) submission_id!: string;
  @ApiProperty({ type: String, enum: ['APPLIED'] }) outcome!: string;
}

/** One roll entry as `getRollCall` selects it. */
export class BoardingRollCallEntryView {
  @ApiProperty({ type: String, format: 'uuid' }) student_id!: string;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  marked_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  marked_at!: string | null;
}

/** One mark stored in a submission's `entries` JSON (`submitRollCall`). */
export class BoardingRollCallMarkView {
  @ApiProperty({ type: String, format: 'uuid' }) learner_id!: string;
  @ApiProperty({ type: String }) status!: string;
}

/** One kept STALE submission as `getRollCall` selects it. */
export class BoardingRollCallConflictView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: 'integer' }) base_version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) submitted_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) submitted_at!: string;
  @ApiProperty({ type: [BoardingRollCallMarkView] })
  entries!: BoardingRollCallMarkView[];
}

/** `getRollCall`: the roll, a learner-keyed entry page and the kept conflicts. */
export class BoardingRollCallReadView {
  @ApiProperty({ type: BoardingRollCallView }) roll_call!: BoardingRollCallView;
  @ApiProperty({ type: [BoardingRollCallEntryView] })
  entries!: BoardingRollCallEntryView[];
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Learner id to pass as `after` for the next page',
  })
  next_after!: string | null;
  @ApiProperty({ type: [BoardingRollCallConflictView] })
  conflicting_submissions!: BoardingRollCallConflictView[];
}

/** EVENT_SELECT of boarding-welfare-event.helper.ts. */
export class BoardingWelfareEventView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) student_id!: string;
  @ApiProperty({ type: String }) category!: string;
  @ApiProperty({ type: String }) detail!: string;
  @ApiProperty({ type: String }) escalation_status!: string;
  @ApiProperty({ type: String, format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `listWelfareEvents`: `boardingPage` of EVENT_SELECT rows. */
export class BoardingWelfareEventPageView {
  @ApiProperty({ type: Boolean }) success!: boolean;
  @ApiProperty({ type: [BoardingWelfareEventView] })
  data!: BoardingWelfareEventView[];
  @ApiProperty({ type: BoardingPlacementListMetaDto })
  meta!: BoardingPlacementListMetaDto;
}
