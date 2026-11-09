import { GradesAcademicReportsService } from './grades-academic-reports.service';
import {
  expectNoCrossSchoolData,
  makeDb,
  schoolSeed,
  settle,
} from './grades-convergence-fixture.spec-helper';

// INV-TENANCY-013: a staff recent-grades read carries the caller's school predicate.

describe('grades-academic-reports.service.ts:87 with-assessments has no school predicate', () => {
  it('does not return a school-B student recent grades to a school-A teacher', async () => {
    const { prisma } = makeDb(schoolSeed('o-a', 'o-b'));
    const out = settle(
      new GradesAcademicReportsService(prisma).recentGradesWithAssessments(
        'u1',
        's1',
      ),
    );
    expectNoCrossSchoolData(await out, []);
  });

  it('control: a school-A teacher still reads a school-A student recent grades', async () => {
    const { prisma } = makeDb(schoolSeed('o-a', 'o-a'));
    const rows = await new GradesAcademicReportsService(
      prisma,
    ).recentGradesWithAssessments('u1', 's1');
    expect(rows).toHaveLength(1);
  });
});
