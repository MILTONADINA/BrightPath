import { PrismaService } from '../prisma/prisma.service';
import {
  chairCoursesPage,
  chairStaffPage,
} from './university-chair-page.helper';

describe('W010 chair action-list pagination', () => {
  const rows = (prefix: string) =>
    Array.from({ length: 101 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      name: `${prefix} ${index + 1}`,
      code: `${prefix}-${index + 1}`,
    }));

  it('returns explicit continuation for 101 relationship-scoped courses', async () => {
    const courses = rows('course-tagged');
    const prisma = {
      academic_departments: {
        findMany: jest.fn().mockResolvedValue([{ id: 'dept-tagged' }]),
      },
      university_courses: {
        findMany: jest.fn().mockResolvedValue(courses),
        count: jest.fn().mockResolvedValue(101),
      },
    } as unknown as PrismaService;

    const page = await chairCoursesPage(
      prisma,
      'tenant-tagged',
      'chair-tagged',
      ['department_chair'],
      { limit: 100 },
    );

    expect(page.items).toHaveLength(100);
    expect(page.pageInfo).toEqual({
      hasMore: true,
      nextCursor: courses[99].id,
      total: 101,
    });
    expect(
      (prisma.university_courses.findMany as jest.Mock).mock.calls[0][0].where,
    ).toEqual({
      tenant_id: 'tenant-tagged',
      department_id: { in: ['dept-tagged'] },
      retired_at: null,
    });
  });

  it('preserves a successful complete staff page', async () => {
    const staff = [
      {
        id: 'staff-tagged',
        user_id: 'user-tagged',
        users: { email: 'tagged@example.test' },
      },
    ];
    const prisma = {
      staff: {
        findMany: jest.fn().mockResolvedValue(staff),
        count: jest.fn().mockResolvedValue(1),
      },
    } as unknown as PrismaService;

    const page = await chairStaffPage(
      prisma,
      'tenant-tagged',
      'admin-tagged',
      ['admin'],
      {},
    );

    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toEqual(staff[0]);
    expect(page.pageInfo).toEqual({
      hasMore: false,
      nextCursor: null,
      total: 1,
    });
  });
});
