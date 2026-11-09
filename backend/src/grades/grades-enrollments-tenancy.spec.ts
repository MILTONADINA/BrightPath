import { GradesEnrollmentsService } from './grades-enrollments.service';
import { GradesUpdateEnrollmentDto } from './dto/update-enrollment.dto';
import {
  expectRefused,
  Hooks,
  makeDb,
  settle,
  T1,
  T2,
} from './grades-convergence-fixture.spec-helper';

// Enrollment tenancy: INV-TENANCY-012 (missing tenant refused) and
// INV-TENANCY-001 (every write carries the explicit tenant_id).

describe('grades-enrollments.service.ts:49 missing tenant returns an empty list', () => {
  it('refuses a caller whose profile has no tenant', async () => {
    const { prisma } = makeDb({ profiles: [{ id: 'u1', tenant_id: null }] });
    const svc = new GradesEnrollmentsService(prisma);
    expectRefused(await settle(svc.listEnrollments('u1', 's1')));
  });

  it('control: an in-tenant caller still lists the student enrollments', async () => {
    const { prisma } = makeDb({
      profiles: [{ id: 'u1', tenant_id: T1 }],
      student_course_enrollments: [
        {
          id: 'e1',
          tenant_id: T1,
          student_id: 's1',
          course_id: 'c1',
          status: 'enrolled',
          grade: 'B',
          enrollment_date: new Date('2026-01-01'),
          courses: null,
        },
      ],
    });
    const out = await new GradesEnrollmentsService(prisma).listEnrollments(
      'u1',
      's1',
    );
    expect(out.data).toHaveLength(1);
    expect(out.meta.total).toBe(1);
  });
});

describe('grades-enrollments.service.ts:173 enrollment update keyed by id alone', () => {
  const enrollment = () => ({
    id: 'e1',
    tenant_id: T1,
    student_id: 's1',
    course_id: 'c1',
    status: 'enrolled',
    grade: 'C',
    enrollment_date: new Date('2026-01-01'),
    courses: null,
  });

  it('does not write an enrollment that is no longer in the caller tenant', async () => {
    const enr = enrollment();
    const hooks: Hooks = {};
    const { prisma } = makeDb(
      {
        profiles: [{ id: 'u1', tenant_id: T1 }],
        student_course_enrollments: [enr],
      },
      hooks,
    );
    // Simulate the row changing tenant between the tenant-scoped findFirst and the write.
    hooks.afterFindFirst = (table, row) => {
      if (table === 'student_course_enrollments') row.tenant_id = T2;
    };
    await settle(
      new GradesEnrollmentsService(prisma).updateEnrollment('u1', 'e1', {
        grade: 'A',
      } as GradesUpdateEnrollmentDto),
    );
    expect(enr.grade).toBe('C');
  });

  it('control: an in-tenant enrollment update writes the grade', async () => {
    const enr = enrollment();
    const { prisma } = makeDb({
      profiles: [{ id: 'u1', tenant_id: T1 }],
      student_course_enrollments: [enr],
    });
    await new GradesEnrollmentsService(prisma).updateEnrollment('u1', 'e1', {
      grade: 'A',
    } as GradesUpdateEnrollmentDto);
    expect(enr.grade).toBe('A');
  });
});
