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
