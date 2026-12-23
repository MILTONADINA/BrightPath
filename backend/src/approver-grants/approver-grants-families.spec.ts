import { approverOperation } from './approver-families';
import { ApproverGrantsService } from './approver-grants.service';
import { NamedApproverService } from './named-approver.service';
import {
  actor,
  input,
  OTHER,
  PERSON,
  SCHOOL,
  TENANT,
  world,
} from './approver-grants.spec-helper';

/** Every family a lifecycle asks a school to name a person for, written out here
 * and not derived from the list under test (collected 2026-12-22; the port and
 * branch of each are in docs/evidence/approver-grants-r4-report.json).
 */
const ASKED = [
  // wire wave a1
  'staff_department',
  'staff_subject_assignment',
  'developmental_milestone',
  'student-achievement',
  'student-certificate',
  'sports-team-membership',
  // wire wave a2
  'privacy.legal_hold',
  'academic.subject_catalogue',
  'institution.programme',
  'analytics.participation_definition',
  // wire wave b
  'security.entry_procedures',
  'security.retention_policy',
  'security.round_assignments',
  'security.work_order_types',
  'security.facility_safety',
  'operation_evidence_collection',
  'report_card_delivery',
  // wire wave c1
  'tvet.competency_rules',
  'tvet.evidence_invalidation',
  'tvet.assessor_qualifications',
  'tvet.placement_records',
  'alumni.quiet_hours',
  'alumni.directory_disclosure',
  'alumni.cost_owner',
  'alumni.metric_values',
  'alumni.geography',
  'alumni.journey',
  'alumni.wire_prerequisite',
  // wire wave c2
  'university.research_panels',
  'university.research_capabilities',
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
  // wire wave d
  'access.duty_conflicts',
  'communication.audience',
  'communication.quiet_hours',
  // LMS wiring round 4
  'lms.external_resources',
  'lms.transfer_limits',
  'lms.guardian_access',
  'lms.accommodations',
  'lms.discussion_policy',
  'lms.completion_evidence',
  'lms.measurement_evidence',
  'lms.media_representations',
  'lms.discussion_holds',
  'lms.discussion_retention',
  'lms.offline_quiz_proofs',
  // tertiary attendance rebuild
  'attendance_session',
  'attendance_unit',
  'attendance_qr',
  'attendance_remark',
  'attendance_capture',
  'attendance_card_revocation',
  'tertiary_attendance_capability_grant',
  'tertiary_attendance_rule',
  // quiz rebuild
  'quiz.policy',
  'quiz.accommodation',
  // finance round 3
  'FINANCE_SUPPLIER',
  'FINANCE_PURCHASE_ORDER',
  // platform operations round 2
  'national_exam_result',
  'evidence_hold',
] as const;

/** Second spellings a consumer must drop, and authorities no school can name. */
const REFUSED = [
  'academic_programme',
  'subject_catalogue',
  'security_round_assignments',
  'security.entry_procedure',
  'competency_rule_versions',
  'competency_outcome_invalidations',
  'competency_assessor_qualifications',
  'placement_records',
  'METRIC_VALUES',
  'GEOGRAPHY',
  'JOURNEY',
  'WIRE_PREREQUISITE',
  'platform.security_profile',
  'platform.redirect_allowlist',
  'release.profile_cells',
  'release.cohort_membership',
  'institution_schema_variants',
  'jurisdiction_profiles',
  'operation_catalogue_entry',
  'lms_capability_profile',
];

describe('the families the lifecycles ask for (FR-029)', () => {
  it.each(ASKED)(
    '%s: the named person passes and a second person does not',
    async (family) => {
      const w = world();
      await new ApproverGrantsService(w.prisma).issue(
        actor(),
        input({ family }),
      );
      const check = new NamedApproverService(w.prisma, {
        user: { tenant_id: TENANT },
      });
      await expect(check.isNamedApprover(SCHOOL, family, PERSON)).resolves.toBe(
        true,
      );
      await expect(check.isNamedApprover(SCHOOL, family, OTHER)).resolves.toBe(
        false,
      );
    },
  );

  it.each(REFUSED)('%s is not a school family', (family) => {
    expect(() => approverOperation(family)).toThrow(
      expect.objectContaining({
        response: { code: 'APPROVER_FAMILY_UNKNOWN' },
      }),
    );
  });
});
