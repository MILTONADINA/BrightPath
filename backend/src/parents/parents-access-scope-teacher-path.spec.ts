import { ForbiddenException } from '@nestjs/common';
import { assertStudentClassInfoAccess } from './parents-access-scope.helper';

function prisma(over: Record<string, unknown> = {}) {
  return {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'teacher', organization_id: 'school-b' }]),
    },
    students: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-b' }),
    },
    guardians: { findFirst: jest.fn().mockResolvedValue(null) },
    staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff1' }) },
    student_enrollments: {
      findFirst: jest.fn().mockResolvedValue({
        class_section_id: 'cs1',
        class_sections: { class_teacher_id: 'staff1' },
      }),
    },
    timetable_entries: { findFirst: jest.fn().mockResolvedValue(null) },
    ...over,
  };
}
const run = (p: unknown) =>
  assertStudentClassInfoAccess(p as never, 'u1', 't1', 's1');

describe('assertStudentClassInfoAccess: teacher relationship path', () => {
  it('denies, without any read, when actor, tenant or student is missing', async () => {
    const p = prisma();
    for (const args of [
      ['', 't1', 's1'],
      ['u1', '', 's1'],
      ['u1', 't1', ''],
    ] as const) {
      await expect(
        assertStudentClassInfoAccess(p as never, ...args),
      ).rejects.toThrow(ForbiddenException);
    }
    expect(p.students.findFirst).not.toHaveBeenCalled();
  });

  it('denies a student that is not live in the caller tenant', async () => {
    const p = prisma({
      students: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(run(p)).rejects.toThrow(ForbiddenException);
    expect(p.students.findFirst.mock.calls[0][0].where).toEqual({
      id: 's1',
      tenant_id: 't1',
      deleted_at: null,
    });
  });

  it("allows the student's class teacher", async () => {
    await expect(run(prisma())).resolves.toBeUndefined();
  });

  it('denies a teacher row for a different school than the student', async () => {
    const p = prisma({
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { role: 'teacher', organization_id: 'school-a' },
          ]),
      },
    });
    await expect(run(p)).rejects.toThrow(ForbiddenException);
    expect(p.staff.findFirst).not.toHaveBeenCalled();
  });

  it('denies a teacher with no live staff record in the student school', async () => {
    const p = prisma({
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(run(p)).rejects.toThrow(ForbiddenException);
    expect(p.staff.findFirst.mock.calls[0][0].where).toMatchObject({
      organization_id: 'school-b',
      deleted_at: null,
    });
  });

  it('denies when the student has no active enrolment', async () => {
    const p = prisma({
      student_enrollments: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(run(p)).rejects.toThrow(ForbiddenException);
  });

  it('a non-class teacher needs a timetable entry for that class section', async () => {
    const enrolment = {
      class_section_id: 'cs1',
      class_sections: { class_teacher_id: 'someone-else' },
    };
    const denied = prisma({
      student_enrollments: {
        findFirst: jest.fn().mockResolvedValue(enrolment),
      },
    });
    await expect(run(denied)).rejects.toThrow(ForbiddenException);
    const allowed = prisma({
      student_enrollments: {
        findFirst: jest.fn().mockResolvedValue(enrolment),
      },
      timetable_entries: {
        findFirst: jest.fn().mockResolvedValue({ id: 'tt' }),
      },
    });
    await expect(run(allowed)).resolves.toBeUndefined();
    expect(
      allowed.timetable_entries.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't1',
      class_section_id: 'cs1',
      teacher_id: 'staff1',
    });
  });

  it('a section without a class teacher falls through to the timetable check', async () => {
    const p = prisma({
      student_enrollments: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ class_section_id: 'cs1', class_sections: null }),
      },
    });
    await expect(run(p)).rejects.toThrow(ForbiddenException);
  });
});
