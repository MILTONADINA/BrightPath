/**
 * The governed course read of feature-62 SR-004: bounded by the distinct
 * subject ids it asks for, so the bound can never cut a course (INV-TRUTH-004).
 */
import { fakeDb } from '../departments/school-records/school-record-fake-db.spec-helper';
import {
  W,
  uuid,
} from '../departments/school-records/school-record-world.spec-helper';
import { governedStaffCourses } from './hod-staff-courses.helper';

const SCIENCE = uuid(501);
const ART = uuid(502);
const HELD: [string, string][] = [
  [W.member, SCIENCE],
  [W.member, ART],
  [W.drafter, SCIENCE],
];

describe('governedStaffCourses', () => {
  const db = fakeDb();

  beforeAll(async () => {
    for (const id of [W.member, W.drafter]) {
      await db.prisma.staff.create({
        data: {
          id,
          tenant_id: W.tenant,
          organization_id: W.schoolA,
          user_id: uuid(600),
        },
      });
    }
    for (const [id, name] of [
      [SCIENCE, 'Science'],
      [ART, 'Art'],
    ]) {
      await db.prisma.subjects.create({
        data: { id, tenant_id: W.tenant, name, code: name },
      });
    }
    for (const [index, [staff_id, subject_id]] of HELD.entries()) {
      const version = await db.prisma.school_record_versions.create({
        data: {
          tenant_id: W.tenant,
          organization_id: W.schoolA,
          family: 'staff_subject_assignment',
          record_key: `${staff_id}:${subject_id}:-:-`,
          version_no: 1,
          intent_id: uuid(700 + index),
          staff_id,
          subject_id,
          ends: false,
          effective_from: new Date('2026-01-01T00:00:00.000Z'),
          reason: 'Teaching allocation',
          drafted_by: uuid(600),
        },
      });
      await db.prisma.school_record_publications.create({
        data: {
          tenant_id: W.tenant,
          version_id: version.id,
          intent_id: uuid(800 + index),
          published_by: uuid(601),
        },
      });
    }
  });

  it('INV-TRUTH-004 bounds the subject read by the distinct ids, so no course is cut', async () => {
    const read = jest.spyOn(db.prisma.subjects, 'findMany');

    const courses = await governedStaffCourses(db.prisma, W.tenant, [
      W.member,
      W.drafter,
    ]);

    expect(
      courses.map((c) => `${c.staff_id} ${c.subjects.name}`).sort(),
    ).toEqual(
      [`${W.member} Art`, `${W.member} Science`, `${W.drafter} Science`].sort(),
    );
    expect(read).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: W.tenant, id: { in: [SCIENCE, ART] } },
        take: 2,
      }),
    );
  });
});
