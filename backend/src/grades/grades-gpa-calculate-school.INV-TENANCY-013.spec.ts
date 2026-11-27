import { NotFoundException } from '@nestjs/common';
import { GradesAcademicStandingService } from './grades-academic-standing.service';
import {
  makeDb,
  settle,
  T1,
  type Seed,
} from './grades-convergence-fixture.spec-helper';

// INV-TENANCY-013 (ADR-006 leaf scope): POST /grades/students/:studentId/gpa/calculate
// is a by-id read of a learner's academic standing. A staff caller whose role
// rows cover school A only must get the same 404 for a school-B student as for
// a missing one, and the enrolment rows it reduces carry the school predicate.

const gpaSeed = (callerOrg: string | null, studentOrg: string): Seed => ({
  profiles: [{ id: 'u1', tenant_id: T1 }],
  user_roles: [
    {
      user_id: 'u1',
      tenant_id: T1,
      role: 'registrar',
      organization_id: callerOrg,
    },
  ],
  students: [
    { id: 's1', tenant_id: T1, organization_id: studentOrg, deleted_at: null },
  ],
  grading_systems: [
    {
      tenant_id: T1,
      is_active: true,
      is_default: true,
      grade_ranges: [{ letter: 'A', points: 4 }],
    },
  ],
  student_course_enrollments: [
    {
      id: 'sce-1',
      tenant_id: T1,
      student_id: 's1',
      grade: 'A',
      credits_earned: 3,
      semester_id: 'sem-1',
      courses: { credit_hours: 3 },
      students: { organization_id: studentOrg },
    },
  ],
});

describe('grades-academic-standing.service.ts calculateGpa has a school predicate (INV-TENANCY-013)', () => {
  it('refuses a school-B student to a school-A registrar with 404', async () => {
    const { prisma } = makeDb(gpaSeed('o-a', 'o-b'));
    const out = await settle(
      new GradesAcademicStandingService(prisma).calculateGpa('u1', 's1', {}),
    );
    if (!('err' in out)) {
      throw new Error(
        `sibling-school GPA disclosed: ${JSON.stringify(out.ok)}`,
      );
    }
    expect(out.err).toBeInstanceOf(NotFoundException);
    expect((out.err as Error).message).toBe('Student not found');
  });

  it('a sibling-school student is the same 404 as a missing one', async () => {
    const { prisma } = makeDb(gpaSeed('o-a', 'o-a'));
    const svc = new GradesAcademicStandingService(prisma);
    await expect(svc.calculateGpa('u1', 'no-such-student', {})).rejects.toThrow(
      new NotFoundException('Student not found'),
    );
  });

  it('control: an in-school student GPA is computed', async () => {
    const { prisma } = makeDb(gpaSeed('o-a', 'o-a'));
    const r = await new GradesAcademicStandingService(prisma).calculateGpa(
      'u1',
      's1',
      { termId: 'sem-1' },
    );
    expect(r).toEqual({
      student_id: 's1',
      cumulative_gpa: 4,
      total_credits: 3,
      total_grade_points: 12,
      term_gpa: 4,
    });
  });

  it('control: a tenant-wide registrar computes a student GPA in any school', async () => {
    const { prisma } = makeDb(gpaSeed(null, 'o-b'));
    const r = await new GradesAcademicStandingService(prisma).calculateGpa(
      'u1',
      's1',
      {},
    );
    expect(r.cumulative_gpa).toBe(4);
  });

  it('the enrolment rows a school-A registrar reduces are confined to school A', async () => {
    const seed = gpaSeed('o-a', 'o-a');
    // A row whose learner relation sits in school B (a moved or mis-stamped
    // enrolment) never enters the reduction for a school-A caller.
    seed.student_course_enrollments.push({
      id: 'sce-2',
      tenant_id: T1,
      student_id: 's1',
      grade: 'A',
      credits_earned: 5,
      semester_id: 'sem-1',
      courses: { credit_hours: 5 },
      students: { organization_id: 'o-b' },
    });
    const { prisma } = makeDb(seed);
    const r = await new GradesAcademicStandingService(prisma).calculateGpa(
      'u1',
      's1',
      {},
    );
    expect(r.total_credits).toBe(3);
  });
});
