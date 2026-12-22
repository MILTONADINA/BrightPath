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
  'decision_vocabularies',
  'examiner_rules',
  'supervision_rules',
  'capstone_rules',
  'tertiary.policy.workload',
  'tertiary.policy.section',
  'tertiary.policy.browse',
  'tertiary.policy.waitlist',
  'tertiary.policy.registration',
  'tertiary.policy.late_transition',
  'staff_research_qualification',
  'staff_research_qualification.policy',
  'staff_research_qualification.read',
  'supervisor_conflict',
  'supervisor_conflict.policy',
  'supervisor_conflict.read',
  'lecturer_qualification',
  'lecturer_qualification.policy',
  'lecturer_qualification.read',
  'delivery_provider',
  'delivery_provider.policy',
  'delivery_provider.read',
  'achievement',
  'achievement.policy',
  'achievement.read',
  'prerequisite_waiver',
  'prerequisite_waiver.policy',
  'prerequisite_waiver.read',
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
  'tvet.competency_rules',
  'tvet.evidence_invalidation',
  'alumni.quiet_hours',
  'academic.publication_policy',
  'academic.assessment_policy',
  'institution.programme',
  'analytics.participation_definition',
  'exchange.external_identifiers',
] as const;
export type ApproverFamily = (typeof APPROVER_FAMILIES)[number];
export const APPROVER_OPERATION_PREFIX = 'school.named_approver.';

export function approverOperation(family: string): string {
  if (!APPROVER_FAMILIES.some((known) => known === family)) {
    throw new ForbiddenException({ code: 'APPROVER_FAMILY_UNKNOWN' });
  }
  return `${APPROVER_OPERATION_PREFIX}${family}`;
}
