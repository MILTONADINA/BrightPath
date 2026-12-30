import { randomUUID } from 'node:crypto';
import { approverOperation } from './approver-families';
import { ApproverGrantsService } from './approver-grants.service';
import { NamedApproverService } from './named-approver.service';
import {
  actor,
  input,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from './approver-grants.spec-helper';

/** Every family a lifecycle asks a school to name a person for, written out here
 * and not derived from the list under test (collected 2026-12-22; the port and
 * branch of each are in docs/evidence/approver-grants-r4-report.json). Wave c2's
 * own university names arrive with that branch and are not repeated here.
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
  'competency_assessor_qualifications',
  'placement_records',
  'alumni.quiet_hours',
  'alumni.directory_disclosure',
  'alumni.cost_owner',
  'METRIC_VALUES',
  'GEOGRAPHY',
  'JOURNEY',
  'WIRE_PREREQUISITE',
  // wire wave c2
  'university.research_panels',
  'university.research_capabilities',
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
  // boarding and staff assignment routes
  'employment.assignments',
  // enrolment read helper: features/feature-96-workflow-identity-enrolment.md
  // FR-013, "a different person whom the school named as approver of
  // `cohort_section_link` publishes it"
  'cohort_section_link',
] as const;

/** Second spellings a consumer must map, and authorities no school can name. */
const REFUSED = [
  'academic_programme',
  'subject_catalogue',
  'security_round_assignments',
  'security.entry_procedure',
  'competency_rule_versions',
  'competency_outcome_invalidations',
  'boarding.welfare.assignments',
  'boarding.placement.assignments',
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
    '%s: the named person passes; a second person, family or school does not',
    async (family) => {
      const w = world();
      // A member of both schools: only the nomination's scope can refuse.
      w.db.user_roles.rows.push({
        id: randomUUID(),
        user_id: PERSON,
        tenant_id: TENANT,
        organization_id: SIBLING,
      });
      await new ApproverGrantsService(w.prisma).issue(
        actor(),
        input({ family }),
      );
      const check = new NamedApproverService(w.prisma, {
        user: { tenant_id: TENANT },
      });
      const another = ASKED[(ASKED.indexOf(family) + 1) % ASKED.length];
      await expect(check.isNamedApprover(SCHOOL, family, PERSON)).resolves.toBe(
        true,
      );
      await expect(check.isNamedApprover(SCHOOL, family, OTHER)).resolves.toBe(
        false,
      );
      await expect(
        check.isNamedApprover(SCHOOL, another, PERSON),
      ).resolves.toBe(false);
      await expect(
        check.isNamedApprover(SIBLING, family, PERSON),
      ).resolves.toBe(false);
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
