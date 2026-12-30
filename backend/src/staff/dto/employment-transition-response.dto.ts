import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the feature-16 employment transition routes
 * (INV-CONTRACT-023): policy versions, transitions, exit custody items and
 * redundancy proposals. These services return the stored Prisma row, so each
 * class lists exactly the scalar columns of its model; a `@db.Date` column is
 * a JS Date at midnight UTC and serializes as a full ISO date-time.
 */

const DATE_COLUMN = 'Calendar date column, serialized as midnight UTC';

/** The stored `employment_policy_versions` row (`EmploymentPolicyService.publish`). */
export class EmploymentPolicyVersionView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String })
  jurisdiction!: string;
  @ApiProperty({ type: String })
  policy_kind!: string;
  @ApiProperty({ type: 'integer' })
  version_no!: number;
  @ApiProperty({ type: 'object', additionalProperties: true })
  rules!: Record<string, unknown>;
  @ApiProperty({ type: String, format: 'date-time', description: DATE_COLUMN })
  effective_from!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** The stored `employment_transitions` row (record and its replay). */
export class EmploymentTransitionView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  staff_id!: string;
  @ApiProperty({ type: String })
  transition_type!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time', description: DATE_COLUMN })
  effective_date!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  policy_version_id!: string;
  @ApiProperty({ type: String })
  evidence_ref!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  verified_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** The stored `employment_exit_work_items` row (open, complete). */
export class EmploymentExitWorkItemView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  staff_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  exit_transition_id!: string;
  @ApiProperty({ type: String })
  item_kind!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, nullable: true })
  evidence_ref!: string | null;
  @ApiProperty({ type: String })
  status!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  opened_by!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  completed_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  completed_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** `EmploymentExitCustodyService.list`: the custody items of one exit. */
export class EmploymentExitWorkItemPageView {
  @ApiProperty({ type: [EmploymentExitWorkItemView] })
  items!: EmploymentExitWorkItemView[];
}

/** The stored `employment_redundancy_proposals` row. */
export class EmploymentRedundancyProposalView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  staff_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  policy_version_id!: string;
  @ApiProperty({ type: String })
  consultation_ref!: string;
  @ApiProperty({ type: String })
  evidence_version_ref!: string;
  @ApiProperty({ type: String })
  employee_response_ref!: string;
  @ApiProperty({ type: String })
  reasons_ref!: string;
  @ApiProperty({ type: String })
  appeal_window_ref!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  proposed_by!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** `REDUNDANCY_PROPOSAL_EFFECT`: a proposal commits, ends and pays nothing. */
export class EmploymentRedundancyEffectView {
  @ApiProperty({ type: Boolean })
  decisionCommitted!: boolean;
  @ApiProperty({ type: Boolean })
  employmentEnded!: boolean;
  @ApiProperty({ type: Boolean })
  payrollWrite!: boolean;
}

/** `EmploymentRedundancyService.propose`. */
export class EmploymentRedundancyProposalResultView {
  @ApiProperty({ type: EmploymentRedundancyProposalView })
  proposal!: EmploymentRedundancyProposalView;
  @ApiProperty({ type: EmploymentRedundancyEffectView })
  effect!: EmploymentRedundancyEffectView;
}
