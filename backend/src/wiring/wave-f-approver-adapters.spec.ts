/**
 * Wave f approver bindings through the real grant adapter, family by family:
 * the named person is admitted; another person, another school and a
 * nomination for a neighbouring family are refused. These families are not on
 * the closed list of this branch, so the list is the shared simulation.
 */
import { approverOperation } from '../approver-grants/approver-families';
import {
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { LmsGovernedAuthorityService } from '../lms/governed-records/lms-governed-authority';
import { SchoolNamedAttendanceApprovers } from '../tertiary-attendance/school-named-attendance-approvers';
import {
  ATTENDANCE_POLICY_FAMILIES,
  CARD_REVOCATION_APPROVER_FAMILY,
  type AttendanceApproverFamily,
} from '../tertiary-attendance/tertiary-attendance-policy.helper';

jest.mock('../approver-grants/approver-families', () =>
  jest
    .requireActual<typeof import('./wave-f-families.spec-helper')>(
      './wave-f-families.spec-helper',
    )
    .familiesWith(
      'attendance_session',
      'attendance_unit',
      'attendance_qr',
      'attendance_remark',
      'attendance_capture',
      'attendance_card_revocation',
      'tertiary_attendance_capability_grant',
      'tertiary_attendance_rule',
      'lms.discussion_holds',
      'lms.discussion_retention',
      'lms.offline_quiz_proofs',
    ),
);

const TERTIARY: readonly AttendanceApproverFamily[] = [
  ...ATTENDANCE_POLICY_FAMILIES,
  CARD_REVOCATION_APPROVER_FAMILY,
  'tertiary_attendance_capability_grant',
  'tertiary_attendance_rule',
];
const GOVERNED = [
  'lms.discussion_holds',
  'lms.discussion_retention',
  'lms.offline_quiz_proofs',
];

function adapter(family: string) {
  const w = world();
  w.nominated({ operations: [approverOperation(family)] });
  const named = new NamedApproverService(w.prisma, {
    user: { tenant_id: TENANT },
  });
  return { w, named };
}

describe.each(TERTIARY)('tertiary approver family %s', (family) => {
  const ask = () => {
    const { named } = adapter(family);
    const port = new SchoolNamedAttendanceApprovers(named);
    return (school: string, person: string, asked = family) =>
      port.isNamedApprover(school, asked, person);
  };

  it('admits the named person and nobody else', async () => {
    const named = ask();
    await expect(named(SCHOOL, PERSON)).resolves.toBe(true);
    await expect(named(SCHOOL, OTHER)).resolves.toBe(false);
    await expect(named(SIBLING, PERSON)).resolves.toBe(false);
    const neighbour = TERTIARY.find((other) => other !== family);
    await expect(named(SCHOOL, PERSON, neighbour)).resolves.toBe(false);
  });
});

describe.each(GOVERNED)('governed LMS approver family %s', (family) => {
  it('admits the named person and refuses everyone else', async () => {
    const { named } = adapter(family);
    const port = new LmsGovernedAuthorityService(named);
    const refused = { response: { code: expect.stringMatching(/^APPROVER_/) } };
    await expect(
      port.requireNamedApprover(SCHOOL, family, PERSON),
    ).resolves.toBeUndefined();
    await expect(
      port.requireNamedApprover(SCHOOL, family, OTHER),
    ).rejects.toMatchObject(refused);
    await expect(
      port.requireNamedApprover(SIBLING, family, PERSON),
    ).rejects.toMatchObject(refused);
    const neighbour = GOVERNED.filter((other) => other !== family)[0];
    await expect(
      port.requireNamedApprover(SCHOOL, neighbour, PERSON),
    ).rejects.toMatchObject(refused);
  });
});
