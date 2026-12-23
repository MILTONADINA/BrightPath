import { ApproverGrantsService } from './approver-grants.service';
import { NamedApproverService } from './named-approver.service';
import {
  actor,
  input,
  PERSON,
  SCHOOL,
  TENANT,
  world,
} from './approver-grants.spec-helper';

/** The families wave c2 asks a school to name a person for, written out here and
 * not derived from the list under test (FR-029; read 2026-12-23 from
 * feature/cloud-wave-c2-r2-fix2-20261222; the site of each is in
 * docs/evidence/cloud-wave-c2-families-report.json).
 */
const ASKED = [
  // research policy publication
  'decision_vocabularies',
  'examiner_rules',
  'supervision_rules',
  'capstone_rules',
  // tertiary registration policy
  'tertiary.policy.workload',
  'tertiary.policy.section',
  'tertiary.policy.browse',
  'tertiary.policy.waitlist',
  'tertiary.policy.registration',
  'tertiary.policy.late_transition',
  // qualification facts, their policies and their reads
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
];

describe('the families wave c2 asks for (FR-029)', () => {
  it.each(ASKED)(
    '%s: a school names a person for it by a stored record',
    async (family) => {
      const w = world();
      await new ApproverGrantsService(w.prisma).issue(
        actor(),
        input({ family }),
      );
      expect(
        w.db.access_grants.rows.filter((row) => row.principal_id === PERSON),
      ).toEqual([
        expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          operations: [`school.named_approver.${family}`],
        }),
      ]);
      const check = new NamedApproverService(w.prisma, {
        user: { tenant_id: TENANT },
      });
      await expect(check.isNamedApprover(SCHOOL, family, PERSON)).resolves.toBe(
        true,
      );
    },
  );
});
