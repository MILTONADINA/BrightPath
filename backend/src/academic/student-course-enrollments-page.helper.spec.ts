import { PrismaService } from '../prisma/prisma.service';
import { findStudentCourseEnrollmentPage } from './student-course-enrollments-page.helper';

describe('findStudentCourseEnrollmentPage (keyset)', () => {
  const rows = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: `e${i + 1}` }));
  const make = (found: unknown[], total: number) => {
    const findMany = jest.fn().mockResolvedValue(found);
    const count = jest.fn().mockResolvedValue(total);
    return {
      findMany,
      count,
      db: {
        student_course_enrollments: { findMany, count },
      } as unknown as PrismaService,
    };
  };
  const where = { student_id: 's1', tenant_id: 't1' };

  it('reads limit + 1 rows ordered by id, tenant-predicated, and reports the cursor', async () => {
    const { db, findMany } = make(rows(3), 7);
    const page = await findStudentCourseEnrollmentPage(db, 't1', 's1', {
      limit: 2,
    });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 3, orderBy: { id: 'asc' }, where }),
    );
    expect(page.meta).toEqual({
      total: 7,
      limit: 2,
      hasMore: true,
      nextCursor: 'e2',
    });
  });

  it('clamps an oversized or non-positive limit to 1..100 and defaults to 25', async () => {
    const big = make([], 0);
    await findStudentCourseEnrollmentPage(big.db, 't1', 's1', { limit: 5000 });
    expect(big.findMany.mock.calls[0][0].take).toBe(101);
    const small = make([], 0);
    await findStudentCourseEnrollmentPage(small.db, 't1', 's1', { limit: 0 });
    expect(small.findMany.mock.calls[0][0].take).toBe(2);
    const none = make([], 0);
    await findStudentCourseEnrollmentPage(none.db, 't1', 's1');
    expect(none.findMany.mock.calls[0][0].take).toBe(26);
  });

  it('applies the cursor to the page query but not to the total', async () => {
    const { db, findMany, count } = make(rows(1), 7);
    await findStudentCourseEnrollmentPage(db, 't1', 's1', {
      limit: 2,
      after: 'c1',
    });
    expect(findMany.mock.calls[0][0].where).toEqual({
      ...where,
      id: { gt: 'c1' },
    });
    expect(count).toHaveBeenCalledWith({ where });
  });
});
