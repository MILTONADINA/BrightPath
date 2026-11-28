import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the university examination routes (INV-CONTRACT-023).
 * Registration-bound commands: accommodation, attempts, decisions, conflicts,
 * eligibility, slips, arrangements and components.
 * Classes named "Whole `model` row" mirror every column of that Prisma model
 * (the service returns the row Prisma creates or reads, without a select);
 * the per-controller `*.response-shape.spec.ts` proves each property set
 * against a row built from `backend/prisma/schema.prisma`.
 */

/** Whole `university_exam_accommodation_decisions` row. */
export class UniversityExamAccommodationDecisionView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  registration_id!: string;
  @ApiProperty({ type: 'integer' })
  decision_version!: number;
  @ApiProperty({ type: String })
  decision_status!: string;
  @ApiProperty({ type: [String] })
  operational_adjustments!: string[];
  @ApiProperty({ type: String })
  reason!: string;
  @ApiProperty({ type: String })
  recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_components` row. */
export class UniversityExamComponentView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  exam_period_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  course_offering_id!: string;
  @ApiProperty({ type: String })
  component_key!: string;
  @ApiProperty({ type: String })
  name!: string;
  @ApiProperty({ type: 'integer' })
  version!: number;
  @ApiProperty({ type: String })
  recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_conflict_declarations` row. */
export class UniversityExamConflictDeclarationView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  registration_id!: string;
  @ApiProperty({ type: String })
  declared_user_id!: string;
  @ApiProperty({ type: String })
  conflict_kind!: string;
  @ApiProperty({ type: String })
  reason!: string;
  @ApiProperty({ type: String })
  recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_attempts` row. */
export class UniversityExamAttemptView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  registration_id!: string;
  @ApiProperty({ type: 'integer' })
  attempt_no!: number;
  @ApiProperty({ type: String })
  attempt_kind!: string;
  @ApiProperty({ type: String })
  reason!: string;
  @ApiProperty({ type: String })
  actor_user_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_registration_decisions` row. */
export class UniversityExamRegistrationDecisionView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  registration_id!: string;
  @ApiProperty({ type: String })
  from_status!: string;
  @ApiProperty({ type: String })
  to_status!: string;
  @ApiProperty({ type: String })
  reason!: string;
  @ApiProperty({ type: String })
  actor_user_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_eligibility_policy_versions` row. */
export class UniversityExamEligibilityPolicyView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: 'integer' })
  policy_version!: number;
  @ApiProperty({ type: [String] })
  rule_refs!: string[];
  @ApiProperty({ type: String })
  notice_text!: string;
  @ApiProperty({ type: String })
  recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_restrictions` row. */
export class UniversityExamRestrictionView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  registration_id!: string;
  @ApiProperty({ type: 'integer' })
  policy_version!: number;
  @ApiProperty({ type: String })
  restriction_scope!: string;
  @ApiProperty({ type: String })
  restriction_status!: string;
  @ApiProperty({ type: String })
  notice_text!: string;
  @ApiProperty({ type: String })
  approval_ref!: string;
  @ApiProperty({ type: String })
  recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, nullable: true })
  appeal_reason!: string | null;
  @ApiProperty({ type: String, nullable: true })
  appealed_by!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  appeal_intent_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_slips` row. */
export class UniversityExamSlipView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  registration_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  recipient_student_id!: string;
  @ApiProperty({ type: String })
  issued_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  local_time!: string;
  @ApiProperty({ type: String })
  clock_timezone!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  issued_instant!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_arrangement_requests` row. */
export class UniversityExamArrangementRequestView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  registration_id!: string;
  @ApiProperty({ type: String })
  requested_by!: string;
  @ApiProperty({ type: String })
  reason!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  local_time!: string;
  @ApiProperty({ type: String })
  clock_timezone!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  requested_instant!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** `projectOperational` (university-exam-accommodation.helper.ts): one seated registration. */
export class UniversityExamAccommodationProjectionView {
  @ApiProperty({ type: String, format: 'uuid' })
  registration_id!: string;
  @ApiProperty({ type: 'integer' })
  seat_number!: number;
  @ApiProperty({ type: String, enum: ['none', 'approved', 'withdrawn'] })
  status!: 'none' | 'approved' | 'withdrawn';
  @ApiProperty({
    type: [String],
    description: 'Approved operational adjustments only; empty unless approved',
  })
  operational_adjustments!: string[];
  @ApiProperty({ type: 'integer', nullable: true })
  decision_version!: number | null;
}

/** One active restriction inside `evaluateEligibility` (university-exam-eligibility.helper.ts). */
export class UniversityExamEligibilityRestrictionView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String })
  restriction_scope!: string;
  @ApiProperty({ type: String })
  restriction_status!: string;
  @ApiProperty({ type: String })
  notice_text!: string;
}

/** `evaluateEligibility` (university-exam-eligibility.helper.ts). */
export class UniversityExamEligibilityOutcomeView {
  @ApiProperty({ type: String, enum: ['eligible', 'restricted'] })
  eligibility!: 'eligible' | 'restricted';
  @ApiProperty({ type: 'integer' })
  policy_version!: number;
  @ApiProperty({ type: [String] })
  referenced_decisions!: string[];
  @ApiProperty({ type: [UniversityExamEligibilityRestrictionView] })
  restrictions!: UniversityExamEligibilityRestrictionView[];
}
