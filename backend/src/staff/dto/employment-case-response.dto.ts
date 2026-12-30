import { ApiProperty } from '@nestjs/swagger';
import { EmploymentRestorationRemedyRecordDto } from './employment-restoration-remedy.dto';

/**
 * Response shapes of the feature-16 employment case routes (INV-CONTRACT-023):
 * appeals, restorations, complaint intake and routing, investigations,
 * evidence and findings. These services return the stored Prisma row, so each
 * class lists exactly the scalar columns of its model; a `@db.Date` column is
 * a JS Date at midnight UTC and serializes as a full ISO date-time. The
 * per-controller `*.response-shape.spec.ts` proves each property set.
 */

const DATE_COLUMN = 'Calendar date column, serialized as midnight UTC';

/** The stored `employment_appeals` row (open, and resolve with its outcome). */
export class EmploymentAppealView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  staff_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  appealed_transition_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  decided_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  opened_by!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  reviewer_user_id!: string | null;
  @ApiProperty({ type: String, nullable: true })
  outcome!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  resolved_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** The stored `employment_restorations` row with its remedies (`withRestorationRemedies`). */
export class EmploymentRestorationView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  staff_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  appeal_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  restored_by!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
  @ApiProperty({ type: [EmploymentRestorationRemedyRecordDto] })
  remedies!: EmploymentRestorationRemedyRecordDto[];
}

/** The stored `employment_complaints` row (intake and its replay). */
export class EmploymentComplaintView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  complainant_staff_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String })
  category!: string;
  @ApiProperty({ type: String })
  allegation_ref!: string;
  @ApiProperty({ type: String })
  status!: string;
  @ApiProperty({ type: String, format: 'date-time', description: DATE_COLUMN })
  received_on!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** `supervisorMinimumView`: category, allegation and complainant withheld. */
export class EmploymentComplaintSupervisorItemView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'date' })
  received_on!: string;
  @ApiProperty({ type: String })
  status!: string;
}

/** `EmploymentComplaintService.listForSupervisor`. */
export class EmploymentComplaintSupervisorPageView {
  @ApiProperty({ type: [EmploymentComplaintSupervisorItemView] })
  items!: EmploymentComplaintSupervisorItemView[];
}

/** The stored `employment_complaint_events` row. */
export class EmploymentComplaintEventView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  complaint_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String })
  event_kind!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  actor_user_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  reviewer_staff_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** `EMPLOYMENT_CASE_NOTICES`: the fixed confidentiality and retaliation notices. */
export class EmploymentCaseNoticesView {
  @ApiProperty({ type: String })
  confidentiality!: string;
  @ApiProperty({ type: String })
  retaliation!: string;
}

/** `EmploymentComplaintCaseService.route`: the routed event plus the notices. */
export class EmploymentComplaintRoutingView {
  @ApiProperty({ type: EmploymentComplaintEventView })
  event!: EmploymentComplaintEventView;
  @ApiProperty({ type: EmploymentCaseNoticesView })
  notices!: EmploymentCaseNoticesView;
}

/** The stored `employment_investigations` row. */
export class EmploymentInvestigationView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  complaint_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  staff_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  investigator_staff_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  opened_by!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** The stored `employment_evidence_items` row. */
export class EmploymentEvidenceItemView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  investigation_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String })
  item_kind!: string;
  @ApiProperty({ type: String })
  evidence_version_ref!: string;
  @ApiProperty({ type: String })
  provenance_ref!: string;
  @ApiProperty({ type: Boolean })
  disclosable_to_subject!: boolean;
  @ApiProperty({ type: String, format: 'uuid' })
  recorded_by!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** The stored `employment_findings` row. */
export class EmploymentFindingView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  staff_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  complaint_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String })
  outcome!: string;
  @ApiProperty({ type: String })
  evidence_version_ref!: string;
  @ApiProperty({ type: String })
  notice_ref!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  finding_officer_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_finding_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  recorded_at!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}
