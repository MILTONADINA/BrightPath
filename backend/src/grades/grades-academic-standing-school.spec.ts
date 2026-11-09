import { GradesAcademicStandingService } from './grades-academic-standing.service';
import {
  expectNoCrossSchoolData,
  makeDb,
  schoolSeed,
  settle,
  T1,
} from './grades-convergence-fixture.spec-helper';

// INV-TENANCY-013 (ADR-006 leaf scope): a staff performance read carries the
// caller's school predicate, not only the tenant.

describe('grades-academic-standing.service.ts:141 performance has no school predicate', () => {
  const EMPTY = {
    average: 0,
    averageGrade: '-',
    totalSubjects: 0,
    passedSubjects: 0,
  };

  it('does not return a school-B student performance to a school-A teacher', async () => {
    const { prisma } = makeDb(schoolSeed('o-a', 'o-b'));
    const out = settle(
      new GradesAcademicStandingService(prisma).performance('u1', 's1'),
    );
    expectNoCrossSchoolData(await out, EMPTY);
  });

  it('control: the same call for an in-school student returns the subject', async () => {
    const { prisma } = makeDb(schoolSeed('o-a', 'o-a'));
    const r = await new GradesAcademicStandingService(prisma).performance(
      'u1',
      's1',
    );
    expect(r.totalSubjects).toBe(1);
  });

  it('control: a tenant-wide teacher still reads a student in any school', async () => {
    const seed = schoolSeed('o-a', 'o-b');
    seed.user_roles = [
      { user_id: 'u1', tenant_id: T1, role: 'teacher', organization_id: null },
    ];
    const { prisma } = makeDb(seed);
    const r = await new GradesAcademicStandingService(prisma).performance(
      'u1',
      's1',
    );
    expect(r.totalSubjects).toBe(1);
  });
});

// The GPA reads (gpaRecords / currentGpa, service :45 programGpas) carry the
// same school predicate for a staff caller (INV-TENANCY-013).
describe('grades-academic-standing.service.ts:45 GPA reads have a school predicate', () => {
  const gpaSeed = (callerOrg: string, studentOrg: string) => {
    const seed = schoolSeed(callerOrg, studentOrg);
    seed.student_program_enrollments = [
      {
        id: 'spe-1',
        tenant_id: T1,
        student_id: 's1',
        status: 'active',
        cumulative_gpa: 3.2,
        total_credits_earned: 30,
        students: { organization_id: studentOrg },
      },
    ];
    return seed;
  };

  it.each(['gpaRecords', 'currentGpa'] as const)(
    '%s does not return a school-B student GPA to a school-A teacher',
    async (method) => {
      const { prisma } = makeDb(gpaSeed('o-a', 'o-b'));
      const rows = await new GradesAcademicStandingService(prisma)[method](
        'u1',
        's1',
      );
      expect(rows).toEqual([]);
    },
  );

  it.each(['gpaRecords', 'currentGpa'] as const)(
    'control: %s returns the in-school student GPA',
    async (method) => {
      const { prisma } = makeDb(gpaSeed('o-a', 'o-a'));
      const rows = await new GradesAcademicStandingService(prisma)[method](
        'u1',
        's1',
      );
      expect(rows).toHaveLength(1);
    },
  );

  it('control: a learner read is not school-filtered (ParentChildGuard decides)', async () => {
    const seed = gpaSeed('o-a', 'o-b');
    seed.user_roles = [
      { user_id: 'u1', tenant_id: T1, role: 'parent', organization_id: null },
    ];
    const { prisma } = makeDb(seed);
    const rows = await new GradesAcademicStandingService(prisma).gpaRecords(
      'u1',
      's1',
      true,
    );
    expect(rows).toHaveLength(1);
  });
});
