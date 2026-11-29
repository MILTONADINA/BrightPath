import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the university examination routes (INV-CONTRACT-023).
 * Integrity, custody, invigilation and examination-mode commands.
 * Classes named "Whole `model` row" mirror every column of that Prisma model
 * (the service returns the row Prisma creates or reads, without a select);
 * the per-controller `*.response-shape.spec.ts` proves each property set
 * against a row built from `backend/prisma/schema.prisma`.
 */

/** Whole `university_exam_custody_gaps` row. */
export class UniversityExamCustodyGapView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  timetable_id!: string;
  @ApiProperty({ type: String })
  handover_kind!: string;
  @ApiProperty({ type: String })
  gap_from_actor!: string;
  @ApiProperty({ type: String })
  gap_to_actor!: string;
  @ApiProperty({ type: String })
  gap_reason!: string;
  @ApiProperty({ type: String })
  recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_invigilator_acknowledgments` row. */
export class UniversityExamInvigilatorAcknowledgmentView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tertiary_exam_timetable_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  staff_id!: string;
  @ApiProperty({ type: String })
  acknowledged_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  local_time!: string;
  @ApiProperty({ type: String })
  clock_timezone!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  acknowledged_instant!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_invigilator_policies` row. */
export class UniversityExamInvigilatorPolicyView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: 'integer' })
  policy_version!: number;
  @ApiProperty({ type: Boolean })
  acknowledgment_required!: boolean;
  @ApiProperty({ type: String })
  reason!: string;
  @ApiProperty({ type: String })
  recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_invigilator_transitions` row. */
export class UniversityExamInvigilatorTransitionView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  invigilator_id!: string;
  @ApiProperty({ type: String })
  operation!: string;
  @ApiProperty({ type: String })
  from_status!: string;
  @ApiProperty({ type: String })
  to_status!: string;
  @ApiProperty({ type: 'integer' })
  base_version!: number;
  @ApiProperty({ type: 'integer' })
  resulting_version!: number;
  @ApiProperty({ type: String })
  reason!: string;
  @ApiProperty({ type: String })
  actor_user_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  local_time!: string;
  @ApiProperty({ type: String })
  clock_timezone!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  transitioned_instant!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_invigilators` row. */
export class UniversityExamInvigilatorView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  tertiary_exam_timetable_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  staff_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  exam_venue_id!: string | null;
  @ApiProperty({ type: String })
  lifecycle_status!: string;
  @ApiProperty({ type: 'integer' })
  lifecycle_version!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  replaces_invigilator_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  updated_at!: string;
}

/** `replacementView`: the replace transition and the replacement assignment. */
export class UniversityExamInvigilatorReplacementView {
  @ApiProperty({ type: UniversityExamInvigilatorTransitionView })
  replaced!: UniversityExamInvigilatorTransitionView;
  @ApiProperty({ type: UniversityExamInvigilatorView })
  replacement!: UniversityExamInvigilatorView;
}

/** Whole `university_exam_mode_custody_profiles` row. */
export class UniversityExamModeCustodyProfileView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String })
  exam_mode!: string;
  @ApiProperty({ type: 'integer' })
  profile_version!: number;
  @ApiProperty({ type: String })
  custody_ref!: string;
  @ApiProperty({ type: String })
  identity_ref!: string;
  @ApiProperty({ type: String })
  accessible_participation_ref!: string;
  @ApiProperty({ type: String })
  timing_ref!: string;
  @ApiProperty({ type: String })
  submission_receipt_ref!: string;
  @ApiProperty({ type: String })
  interruption_recovery_ref!: string;
  @ApiProperty({ type: String })
  recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_mode_activations` row. */
export class UniversityExamModeActivationView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String })
  exam_mode!: string;
  @ApiProperty({ type: 'integer' })
  activation_version!: number;
  @ApiProperty({ type: String })
  status!: string;
  @ApiProperty({ type: String })
  authority_ref!: string;
  @ApiProperty({ type: String })
  reason!: string;
  @ApiProperty({ type: String })
  actor_user_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** `projectIncident` (university-exam-integrity.helper.ts): no reason, actor or evidence. */
export class UniversityExamIntegrityIncidentView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  timetable_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  registration_id!: string;
  @ApiProperty({ type: String })
  incident_kind!: string;
  @ApiProperty({ type: String })
  incident_status!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}
