import { ForbiddenException } from '@nestjs/common';
import { TimetableStudentService } from './timetable-student.service';

/**
 * INV-TENANCY-013 — GET /timetables/student/:studentId refuses a learner id
 * the caller has no scope over the SAME way whether or not it exists.
 *
 * Found by an authenticated read-only test on local staging: a school-A
 * teacher got 403 for a sibling-school learner but 200 (empty array) for
 * another tenant's learner and for a random id. The double resolves `students`
 * only through the predicates the query carries.
 */
const TENANT_A = 'tenant-a';
const STUDENTS = [
  { id: 'learner-a', tenant_id: TENANT_A, organization_id: 'org-a' },
  { id: 'learner-b', tenant_id: TENANT_A, organization_id: 'org-b' },
  { id: 'learner-x', tenant_id: 'tenant-x', organization_id: 'org-x' },
];
const REFUSAL = 'Your role is not scoped to this student school';

function buildPrisma() {
  return {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'teacher', organization_id: 'org-a' }]),
    },
    students: {
      findFirst: jest.fn(
        ({ where }: { where: { id: string; tenant_id?: string } }) => {
          const row = STUDENTS.find(
            (student) =>
              student.id === where.id &&
              (where.tenant_id === undefined ||
                student.tenant_id === where.tenant_id),
          );
          return Promise.resolve(
            row ? { organization_id: row.organization_id } : null,
          );
        },
      ),
    },
    student_enrollments: {
      findFirst: jest.fn().mockResolvedValue({ class_section_id: 'cs-1' }),
    },
    timetables: { findFirst: jest.fn().mockResolvedValue({ id: 'tt-1' }) },
    timetable_entries: {
      findMany: jest.fn().mockResolvedValue([{ id: 'entry-1' }]),
    },
  };
}

describe('INV-TENANCY-013 timetable by student id', () => {
  it.each(['learner-b', 'learner-x', 'learner-missing'])(
    'refuses a school-A teacher the timetable of %s with one 403 and reads no schedule',
    async (studentId) => {
      const prisma = buildPrisma();
      const service = new TimetableStudentService(prisma as never);

      const refusal = service.getStudentSchedule('teacher-a', studentId);

      await expect(refusal).rejects.toBeInstanceOf(ForbiddenException);
      await expect(refusal).rejects.toThrow(REFUSAL);
      expect(prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
      expect(prisma.timetable_entries.findMany).not.toHaveBeenCalled();
    },
  );

  it('serves a school-A learner with tenant and school in the schedule queries (positive control)', async () => {
    const prisma = buildPrisma();
    const service = new TimetableStudentService(prisma as never);

    await expect(
      service.getStudentSchedule('teacher-a', 'learner-a'),
    ).resolves.toEqual([{ id: 'entry-1' }]);
    expect(prisma.students.findFirst.mock.calls[0][0].where).toEqual({
      id: 'learner-a',
      tenant_id: TENANT_A,
      deleted_at: null,
    });
    expect(prisma.timetables.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT_A,
      organization_id: 'org-a',
      is_active: true,
    });
  });
});

describe('INV-TENANCY-013 timetable by student id — verifier controls', () => {
  function adminPrisma() {
    const prisma = buildPrisma();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    return prisma;
  }

  it('serves a tenant-wide administrator a sibling-school learner of its tenant', async () => {
    const prisma = adminPrisma();
    const service = new TimetableStudentService(prisma as never);

    await expect(
      service.getStudentSchedule('admin-a', 'learner-b'),
    ).resolves.toEqual([{ id: 'entry-1' }]);
    expect(prisma.timetables.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT_A,
      organization_id: 'org-b',
      is_active: true,
    });
  });

  it.each(['learner-x', 'learner-missing'])(
    'refuses a tenant-wide administrator %s with the same 403',
    async (studentId) => {
      const prisma = adminPrisma();
      const service = new TimetableStudentService(prisma as never);

      await expect(
        service.getStudentSchedule('admin-a', studentId),
      ).rejects.toThrow(REFUSAL);
      expect(prisma.timetable_entries.findMany).not.toHaveBeenCalled();
    },
  );
});
