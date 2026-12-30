import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  STAFF_DATA_PARTITIONS,
  type StaffDataPartition,
} from '../../common/capabilities/employment-relationships.capabilities';
import { EmploymentRelationshipsPageMetaDto } from './employment-relationships.dto';

/**
 * Response shapes of the feature-17 employment relationship routes
 * (INV-CONTRACT-023). Writes return the stored Prisma row (every scalar column
 * of the model; a `@db.Date` column is a JS Date at midnight UTC and
 * serializes as a full ISO date-time). Reads return the allowlisted
 * `projectEmployment` view, whose dates are `YYYY-MM-DD` strings.
 */

const DATE_COLUMN = 'Calendar date column, serialized as midnight UTC';

/** A decrypted partition payload: any stored JSON value. */
const JSON_VALUE = {
  nullable: true,
  oneOf: [
    { type: 'object' },
    { type: 'array', items: {} },
    { type: 'string' },
    { type: 'number' },
    { type: 'boolean' },
  ],
};

/** The stored `hr_employments` row. */
export class EmploymentRecordView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  staff_id!: string;
  @ApiProperty({ type: String })
  status!: string;
  @ApiProperty({ type: String, format: 'date-time', description: DATE_COLUMN })
  effective_from!: string;
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: DATE_COLUMN,
    nullable: true,
  })
  effective_to!: string | null;
  @ApiProperty({ type: 'integer' })
  current_version!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  current_version_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  updated_at!: string;
}

/** `EmploymentRelationshipsTermsService.create`: hiring never grants access. */
export class EmploymentCreateResultView {
  @ApiProperty({ type: EmploymentRecordView })
  employment!: EmploymentRecordView;
  @ApiProperty({ type: Boolean, description: 'Always false' })
  access_granted!: boolean;
}

/** The stored `hr_employment_versions` row (`appendVersionIn`). */
export class EmploymentVersionView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  employment_id!: string;
  @ApiProperty({ type: 'integer' })
  version!: number;
  @ApiProperty({ type: String, format: 'date-time', description: DATE_COLUMN })
  effective_from!: string;
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: DATE_COLUMN,
    nullable: true,
  })
  effective_to!: string | null;
  @ApiProperty({ type: String, nullable: true })
  terms_ref!: string | null;
  @ApiProperty({ type: String })
  proof_class!: string;
  @ApiProperty({ type: String })
  proof_issuer!: string;
  @ApiProperty({ type: String, format: 'date-time', description: DATE_COLUMN })
  proof_date!: string;
  @ApiProperty({ type: String, nullable: true })
  reason!: string | null;
  @ApiProperty({ type: String, format: 'uuid' })
  actor_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  prior_version_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** `projectEmployment` of the employment view (list item). */
export class EmploymentProjectionView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String })
  status!: string;
  @ApiProperty({ type: String, format: 'date' })
  effective_from!: string;
  @ApiProperty({ type: String, format: 'date', nullable: true })
  effective_to!: string | null;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'List only: the staff member name, else the staff number',
  })
  staff_name?: string | null;
}

/** `EmploymentRelationshipsReadService.list`. */
export class EmploymentProjectionPageView {
  @ApiProperty({ type: [EmploymentProjectionView] })
  data!: EmploymentProjectionView[];
  @ApiProperty({ type: EmploymentRelationshipsPageMetaDto })
  meta!: EmploymentRelationshipsPageMetaDto;
}

/** The end in force of one assignment: its earliest appended ending. */
export class EmploymentAssignmentEndingView {
  @ApiProperty({ type: String, format: 'date-time', description: DATE_COLUMN })
  effective_at!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  recorded_by!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  recorded_at!: string;
}

/** The selected `hr_staff_assignments` columns of one employment. */
export class EmploymentAssignmentView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String })
  kind!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  target_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time', description: DATE_COLUMN })
  effective_from!: string;
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: DATE_COLUMN,
  })
  effective_to!: string | null;
  @ApiPropertyOptional({
    type: EmploymentAssignmentEndingView,
    description:
      'Present once an ending is recorded; it may be in the future. Absent means open.',
  })
  ending?: EmploymentAssignmentEndingView;
}

/** `EmploymentRelationshipsReadService.findOne`: the projection plus assignments. */
export class EmploymentDetailView extends EmploymentProjectionView {
  @ApiProperty({ type: [EmploymentAssignmentView] })
  assignments!: EmploymentAssignmentView[];
}

/** One decrypted row of a purpose partition. */
export class EmploymentPartitionRowView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  employment_id!: string;
  @ApiProperty({ type: String })
  classification!: string;
  @ApiProperty({ ...JSON_VALUE, description: 'Decrypted partition payload' })
  payload!: unknown;
}

/** `EmploymentRelationshipsReadService.readPartition`: one partition only. */
export class EmploymentPartitionReadView {
  @ApiProperty({ type: String, enum: [...STAFF_DATA_PARTITIONS] })
  partition!: StaffDataPartition;
  @ApiProperty({ type: [EmploymentPartitionRowView] })
  data!: EmploymentPartitionRowView[];
}

/** The stored `hr_exit_transitions` row (schedule, and cancel with its cancellation). */
export class EmploymentExitTransitionView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  employment_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  effective_at!: string;
  @ApiProperty({ type: String })
  state!: string;
  @ApiProperty({ type: String })
  reason!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  actor_id!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  cancelled_at!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  cancelled_by!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  cancel_intent_id!: string | null;
  @ApiProperty({ type: String, nullable: true })
  cancel_reason!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  fencing_event_ref!: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** The stored `hr_linkages` row (`EmploymentRelationshipsLinkageService.record`). */
export class EmploymentLinkageRecordView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String })
  scope_kind!: string;
  @ApiProperty({ type: String })
  kind!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  left_ref!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  right_ref!: string;
  @ApiProperty({ type: String })
  proof_ref!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  requested_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  verified_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}
