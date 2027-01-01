import { ForbiddenException } from '@nestjs/common';

/** Closed nomination families, not release admission or domain permissions.
 * Source: module-pages/*-20261222.md, school/institution decisions of 22 Dec.
 * Add a family here; never accept a wildcard, role label or arbitrary operation.
 */
export const APPROVER_FAMILIES = [
  'admissions.evidence_criteria',
  'admissions.offer_terms',
  'admissions.expiry',
  'admissions.capacity',
  'progression.policy',
  'conduct.purpose_grants',
  'conduct.safety_appointments',
  'conduct.retention_appointments',
  'university.research_panels',
  'university.research_catalogue',
  'university.research_capabilities',
  'university.research_progress',
  'university.research_submission',
  'university.research_ethics',
  'university.research_examination',
  'university.research_awards',
  'university.exam_moderation',
  'university.exam_results',
  'university.exam_progression',
  'university.exam_classification',
  'university.qualification_verification',
  'university.provider_admission',
  'university.prior_achievement',
  'university.waivers',
  'university.conflict_clearance',
  'boarding.placement_assignments',
  'boarding.welfare_assignments',
  'security.round_assignments',
  'security.entry_procedures',
  'security.work_order_types',
  'security.facility_safety',
  'access.duty_conflicts',
  'lms.external_resources',
  'lms.guardian_access',
  'lms.accommodations',
  'lms.discussion_policy',
  'lms.completion_evidence',
  'lms.transfer_limits',
  'lms.measurement_evidence',
  'lms.media_representations',
  'tvet.competency_rules',
  'tvet.evidence_invalidation',
  'alumni.quiet_hours',
  'academic.publication_policy',
  'academic.assessment_policy',
  'institution.programme',
  'analytics.participation_definition',
  'exchange.external_identifiers',
  // Asked for by the module lifecycles (FR-029). A listed family only lets a
  // school name a person; it enables no operation and supplies no rule.
  'staff_department',
  'staff_subject_assignment',
  'developmental_milestone',
  'student-achievement',
  'student-certificate',
  'sports-team-membership',
  'privacy.legal_hold',
  'academic.subject_catalogue',
  'security.retention_policy',
  'operation_evidence_collection',
  'report_card_delivery',
  'competency_assessor_qualifications',
  'placement_records',
  'alumni.directory_disclosure',
  'alumni.cost_owner',
  'METRIC_VALUES',
  'GEOGRAPHY',
  'JOURNEY',
  'WIRE_PREREQUISITE',
  'communication.audience',
  'communication.quiet_hours',
  'lms.discussion_holds',
  'lms.discussion_retention',
  'lms.offline_quiz_proofs',
  'attendance_session',
  'attendance_unit',
  'attendance_qr',
  'attendance_remark',
  'attendance_capture',
  'attendance_card_revocation',
  'tertiary_attendance_capability_grant',
  'tertiary_attendance_rule',
  'quiz.policy',
  'quiz.accommodation',
  'FINANCE_SUPPLIER',
  'FINANCE_PURCHASE_ORDER',
  'national_exam_result',
  'evidence_hold',
  'employment.assignments',
  // Research holder families (feature-30 FR-070): each names who performs one
  // act. A publisher or appointer family above confers none of them.
  'university.research_ethics_approval',
  'university.research_supervisor_assignment',
  'university.research_examiner_appointment',
  'university.research_result_issue',
  'university.research_data_grant_issue',
  // Feature 96 FR-013: who publishes a cohort to class-section link.
  'cohort_section_link',
  // Feature 77 FR-029: who publishes or withdraws one research policy family.
  'decision_vocabularies',
  'examiner_rules',
  'supervision_rules',
  'capstone_rules',
  // Feature 21 P3-34: independent guardian hold and withdrawal review.
  'guardian_review',
] as const;
export type ApproverFamily = (typeof APPROVER_FAMILIES)[number];
export const APPROVER_OPERATION_PREFIX = 'school.named_approver.';

export function approverOperation(family: string): string {
  if (!APPROVER_FAMILIES.some((known) => known === family)) {
    throw new ForbiddenException({ code: 'APPROVER_FAMILY_UNKNOWN' });
  }
  return `${APPROVER_OPERATION_PREFIX}${family}`;
}
