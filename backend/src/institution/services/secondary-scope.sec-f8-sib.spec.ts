import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { SecondaryPrefectService } from './secondary-prefect.service';
import { SecondarySubjectCombinationService } from './secondary-subject-combination.service';
import { SecondaryUniversityService } from './secondary-university.service';

/**
 * SEC-F8-SIB (INV-TENANCY-002, ADR-006 one school per leaf): siblings of SEC-F8
 * left by the first pass. Each was a tenant-only query (or a staff
 * short-circuit) over learner-linked data, so a TEACHER@school-A reached
 * school B: the prefect board/duty roster, a named learner's subject
 * registrations, and staff create/update of university applications.
 */
type Row = { role: string; organization_id: string | null };

const STUDENT_B = { id: 'stu-b', organization_id: 'school-b' };

/** Honour a `students: { organization_id: { in } }` predicate like Postgres. */
function inScope(where: any): boolean {
  const allowed = where?.students?.organization_id?.in;
  return !allowed || allowed.includes(STUDENT_B.organization_id);
}

function prismaFor(rows: Row[]) {
  return {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ id: 'u1', tenant_id: 't1' }),
    },
    user_roles: { findMany: jest.fn().mockResolvedValue(rows) },
    students: {
      findFirst: jest.fn(async ({ where }: any) => {
        if (where.id !== STUDENT_B.id) return null;
        if (where.profile_id) return null; // stu-b is not the caller's own row
        const allowed = where.organization_id?.in;
        if (allowed && !allowed.includes(STUDENT_B.organization_id)) {
          return null;
        }
        return STUDENT_B;
      }),
    },
    guardians: { findFirst: jest.fn().mockResolvedValue(null) },
    learner_relationships: { findFirst: jest.fn().mockResolvedValue(null) },
    organizations: { findFirst: jest.fn().mockResolvedValue(null) },
    staff: { findFirst: jest.fn().mockResolvedValue(null) },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    academic_years: {
      findFirst: jest.fn().mockResolvedValue({ id: 'ay-1' }),
    },
    prefect_board: {
      findMany: jest.fn().mockResolvedValue([]),
      // pf-b sits on school B's board.
      findFirst: jest.fn(async ({ where }: any) =>
        where.id === 'pf-b' && inScope(where) ? { id: 'pf-b' } : null,
      ),
      create: jest.fn().mockResolvedValue({ id: 'pf-new' }),
      update: jest.fn().mockResolvedValue({ id: 'pf-b' }),
    },
    prefect_duty_roster: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'duty-1' }),
    },
    student_subject_combinations: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(async ({ where }: any) =>
        where.id === 'reg-b'
          ? { id: 'reg-b', student_id: STUDENT_B.id, tenant_id: 't1' }
          : null,
      ),
      create: jest.fn().mockResolvedValue({ id: 'reg-new' }),
      update: jest.fn().mockResolvedValue({ id: 'reg-b' }),
    },
    subject_combinations: {
      findFirst: jest.fn().mockResolvedValue({ id: 'comb-1' }),
    },
    university_applications: {
      findFirst: jest.fn().mockResolvedValue({ student_id: STUDENT_B.id }),
      create: jest.fn().mockResolvedValue({ id: 'app-new' }),
      update: jest.fn().mockResolvedValue({ id: 'app-b' }),
    },
  } as any;
}

const teacherA: Row[] = [{ role: 'teacher', organization_id: 'school-a' }];
const teacherB: Row[] = [{ role: 'teacher', organization_id: 'school-b' }];
const adminA: Row[] = [{ role: 'admin', organization_id: 'school-a' }];
const studentA: Row[] = [{ role: 'student', organization_id: 'school-a' }];

describe('SEC-F8-SIB-1 prefect board and duty roster are school-scoped', () => {
  it('SEC-F8-SIB-1 the board list is filtered to the caller school, never tenant-wide', async () => {
    const prisma = prismaFor(teacherA);
    await new SecondaryPrefectService(prisma).getPrefectBoard('u1');
    expect(prisma.prefect_board.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 't1',
          students: { organization_id: { in: ['school-a'] } },
        },
      }),
    );
  });

  it('SEC-F8-SIB-1 a STUDENT@A sees only its own school board', async () => {
    const prisma = prismaFor(studentA);
    await new SecondaryPrefectService(prisma).getPrefectBoard('u1');
    expect(prisma.prefect_board.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      students: { organization_id: { in: ['school-a'] } },
    });
  });

  it('SEC-F8-SIB-1 the duty roster carries the same school predicate', async () => {
    const prisma = prismaFor(teacherA);
    await new SecondaryPrefectService(prisma).getPrefectDutyRoster('u1');
    expect(prisma.prefect_duty_roster.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      prefect_board: {
        tenant_id: 't1',
        students: { organization_id: { in: ['school-a'] } },
      },
    });
  });

  it('SEC-F8-SIB-1 a TEACHER@A cannot appoint a school-B learner as prefect', async () => {
    const prisma = prismaFor(teacherA);
    await expect(
      new SecondaryPrefectService(prisma).appointPrefect('u1', {
        student_id: STUDENT_B.id,
        position: 'Head Prefect',
      } as any),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.prefect_board.create).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-1 a TEACHER@A cannot remove a school-B prefect', async () => {
    const prisma = prismaFor(teacherA);
    await expect(
      new SecondaryPrefectService(prisma).removePrefect('u1', 'pf-b'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.prefect_board.update).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-1 an ADMIN@A cannot assign a duty to a school-B prefect', async () => {
    const prisma = prismaFor(adminA);
    await expect(
      new SecondaryPrefectService(prisma).assignPrefectDuty('u1', {
        id: '00000000-0000-4000-8000-000000000001',
        prefect_id: 'pf-b',
        duty_date: '2026-11-18',
        duty: 'gate',
      } as any),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.prefect_duty_roster.create).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-1 a TEACHER@B still removes its own school prefect', async () => {
    const prisma = prismaFor(teacherB);
    await new SecondaryPrefectService(prisma).removePrefect('u1', 'pf-b');
    expect(prisma.prefect_board.update).toHaveBeenCalled();
  });
});

describe('SEC-F8-SIB-2 subject registrations of a named learner are school/ownership-scoped', () => {
  it('SEC-F8-SIB-2 a TEACHER@A cannot read a school-B learner registrations', async () => {
    const prisma = prismaFor(teacherA);
    await expect(
      new SecondarySubjectCombinationService(
        prisma,
      ).getStudentSubjectRegistrations('u1', STUDENT_B.id, ['teacher']),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.student_subject_combinations.findMany).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-2 an unrelated PARENT is refused at the service, not only by the guard', async () => {
    const prisma = prismaFor([{ role: 'parent', organization_id: 'school-b' }]);
    await expect(
      new SecondarySubjectCombinationService(
        prisma,
      ).getStudentSubjectRegistrations('u1', STUDENT_B.id),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.student_subject_combinations.findMany).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-2 a TEACHER@B still reads its own learner registrations', async () => {
    const prisma = prismaFor(teacherB);
    await expect(
      new SecondarySubjectCombinationService(
        prisma,
      ).getStudentSubjectRegistrations('u1', STUDENT_B.id, ['teacher']),
    ).resolves.toEqual([]);
  });

  it('SEC-F8-SIB-2 a TEACHER@A cannot register or withdraw a school-B learner', async () => {
    const prisma = prismaFor(teacherA);
    const svc = new SecondarySubjectCombinationService(prisma);
    await expect(
      svc.registerSubjectCombination(
        'u1',
        { student_id: STUDENT_B.id, combination_id: 'comb-1' } as any,
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      svc.withdrawSubjectCombination(
        'u1',
        { registration_id: 'reg-b' } as any,
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.student_subject_combinations.create).not.toHaveBeenCalled();
    expect(prisma.student_subject_combinations.update).not.toHaveBeenCalled();
  });
});

describe('SEC-F8-SIB-3 staff writes to university applications are school-scoped', () => {
  it('SEC-F8-SIB-3 a TEACHER@A cannot create an application for a school-B learner', async () => {
    const prisma = prismaFor(teacherA);
    await expect(
      new SecondaryUniversityService(prisma).createUniversityApplication(
        'u1',
        {
          id: '00000000-0000-4000-8000-000000000002',
          student_id: STUDENT_B.id,
          university_name: 'U',
        } as any,
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.university_applications.create).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-3 a TEACHER@A cannot overwrite the decision on a school-B application', async () => {
    const prisma = prismaFor(teacherA);
    await expect(
      new SecondaryUniversityService(prisma).updateUniversityApplication(
        'u1',
        'app-b',
        { status: 'rejected' } as any,
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.university_applications.update).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-3 a TEACHER@B still updates its own school application', async () => {
    const prisma = prismaFor(teacherB);
    await new SecondaryUniversityService(prisma).updateUniversityApplication(
      'u1',
      'app-b',
      { status: 'accepted' } as any,
      ['teacher'],
    );
    expect(prisma.university_applications.update).toHaveBeenCalledWith({
      where: { id: 'app-b' },
      data: { status: 'accepted', notes: undefined },
    });
  });
});
