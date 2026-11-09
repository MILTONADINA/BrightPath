import { Test, TestingModule } from '@nestjs/testing';
import { LmsMaterialsQueryService } from './lms-materials-query.service';
import { PrismaService } from '../prisma/prisma.service';

describe('LmsMaterialsQueryService', () => {
  let service: LmsMaterialsQueryService;
  let prisma: {
    course_materials: { findMany: jest.Mock; count: jest.Mock };
    user_roles: { findMany: jest.Mock };
    students: { findFirst: jest.Mock };
    student_guardians: { findMany: jest.Mock };
    student_enrollments: { findMany: jest.Mock };
    student_course_enrollments: { findMany: jest.Mock };
  };

  const sampleRow = {
    id: 'm1',
    title: 'Lecture',
    material_type: 'document',
    file_url: '/f.pdf',
    description: null,
    course_id: 'c1',
    visibility: null,
    display_order: null,
    created_at: new Date(),
    updated_at: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LmsMaterialsQueryService,
        {
          provide: PrismaService,
          useValue: {
            course_materials: { findMany: jest.fn(), count: jest.fn() },
            user_roles: {
              findMany: jest
                .fn()
                .mockResolvedValue([{ role: 'admin', organization_id: null }]),
            },
            students: { findFirst: jest.fn() },
            student_guardians: { findMany: jest.fn() },
            student_enrollments: { findMany: jest.fn() },
            student_course_enrollments: {
              findMany: jest.fn().mockResolvedValue([]),
            },
          },
        },
      ],
    }).compile();

    service = module.get(LmsMaterialsQueryService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('staff view', () => {
    it('returns the whole tenant with no visibility/class restriction', async () => {
      prisma.course_materials.findMany.mockResolvedValue([sampleRow]);

      const result = await service.listDetailed({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['teacher'],
      });

      expect(result.data).toHaveLength(1);
      // default fallbacks applied (visibility null → the safe DB default)
      expect(result.data[0].material_type).toBe('document');
      expect(result.data[0].visibility).toBe('students_only');
      const where = prisma.course_materials.findMany.mock.calls[0][0].where;
      expect(where).toEqual({
        tenant_id: 't1',
        AND: [{ OR: [{}] }],
      });
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('honors a classId filter for staff', async () => {
      prisma.course_materials.findMany.mockResolvedValue([]);
      await service.listDetailed({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['admin'],
        classId: 'class-9',
      });
      const where = prisma.course_materials.findMany.mock.calls[0][0].where;
      expect(where).toEqual({
        tenant_id: 't1',
        class_id: 'class-9',
        AND: [{ OR: [{}] }],
      });
    });

    it('preserves tenant-wide access for a school admin', async () => {
      prisma.course_materials.findMany.mockResolvedValue([
        { ...sampleRow, id: 'school-admin-private', visibility: 'private' },
      ]);

      const result = await service.listDetailed({
        tenantId: 't1',
        userId: 'school-admin',
        userRoles: ['school_admin'],
      });

      expect(prisma.course_materials.findMany).toHaveBeenCalledTimes(1);
      expect(prisma.course_materials.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 't1',
        AND: [{ OR: [{}] }],
      });
      expect(result.data).toHaveLength(1);
      expect(result.data[0]).toMatchObject({
        id: 'school-admin-private',
        visibility: 'private',
      });
    });

    it('keeps TEACHER@school-A private access separate from STUDENT@school-B published access', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'teacher', organization_id: 'school-a' },
        { role: 'student', organization_id: 'school-b' },
      ]);
      prisma.students.findFirst.mockResolvedValue({ id: 'student-school-b' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { class_sections: { class_id: 'class-school-b' } },
      ]);
      prisma.course_materials.findMany.mockResolvedValue([]);

      await service.listDetailed({
        tenantId: 'tenant-dual-role',
        userId: 'dual-role-user',
        userRoles: ['teacher', 'student'],
      });

      const where = prisma.course_materials.findMany.mock.calls[0][0].where;
      expect(where.AND[0].OR).toEqual([
        { organization_id: { in: ['school-a'] } },
        {
          AND: [
            { class_id: { in: ['class-school-b'] } },
            { visibility: { in: ['students_only', 'public'] } },
          ],
        },
      ]);
      expect(where.AND[0].OR).not.toContainEqual({
        organization_id: { in: ['school-b'] },
      });
      expect(prisma.user_roles.findMany).toHaveBeenCalledWith({
        where: {
          user_id: 'dual-role-user',
          tenant_id: 'tenant-dual-role',
        },
        select: { role: true, organization_id: true },
        distinct: ['role', 'organization_id'],
      });
    });
  });

  describe('student view (publish + enrollment gate)', () => {
    function mockEnrollment(classIds: string[]) {
      prisma.students.findFirst.mockResolvedValue({ id: 's1' });
      prisma.student_enrollments.findMany.mockResolvedValue(
        classIds.map((id) => ({ class_sections: { class_id: id } })),
      );
    }

    it('never queries private rows and scopes to enrolled classes', async () => {
      mockEnrollment(['class-a', 'class-b']);
      prisma.course_materials.findMany.mockResolvedValue([]);

      await service.listDetailed({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['student'],
      });

      const where = prisma.course_materials.findMany.mock.calls[0][0].where;
      const accessBranches = where.AND[0].OR;
      expect(accessBranches).toContainEqual({
        AND: [
          { class_id: { in: ['class-a', 'class-b'] } },
          { visibility: { in: ['students_only', 'public'] } },
        ],
      });
      // crucial: 'private' is NOT in the allowed visibility set
      expect(JSON.stringify(accessBranches)).not.toContain('private');
    });

    it('returns [] when the student has no enrollments', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 's1' });
      prisma.student_enrollments.findMany.mockResolvedValue([]);

      const result = await service.listDetailed({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['student'],
      });
      expect(result).toEqual({
        data: [],
        meta: expect.objectContaining({
          limit: 100,
          hasMore: false,
          nextCursor: null,
        }),
      });
      expect(prisma.course_materials.findMany).not.toHaveBeenCalled();
    });

    it('returns [] when no student row resolves for the user', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      const result = await service.listDetailed({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['student'],
      });
      expect(result).toEqual({
        data: [],
        meta: expect.objectContaining({
          limit: 100,
          hasMore: false,
          nextCursor: null,
        }),
      });
    });

    it('returns [] when userId is missing', async () => {
      const result = await service.listDetailed({
        tenantId: 't1',
        userId: undefined,
        userRoles: ['student'],
      });
      expect(result).toEqual({
        data: [],
        meta: expect.objectContaining({
          limit: 100,
          hasMore: false,
          nextCursor: null,
        }),
      });
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('narrows to a requested classId only if enrolled', async () => {
      mockEnrollment(['class-a', 'class-b']);
      prisma.course_materials.findMany.mockResolvedValue([]);

      await service.listDetailed({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['student'],
        classId: 'class-a',
      });
      const where = prisma.course_materials.findMany.mock.calls[0][0].where;
      expect(where.class_id).toBe('class-a');
      expect(where.AND[0].OR).toContainEqual({
        AND: [
          { class_id: { in: ['class-a', 'class-b'] } },
          { visibility: { in: ['students_only', 'public'] } },
        ],
      });
    });

    it('returns [] when a student requests a class they are NOT enrolled in', async () => {
      mockEnrollment(['class-a']);
      prisma.course_materials.findMany.mockResolvedValue([]);

      const result = await service.listDetailed({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['student'],
        classId: 'class-x',
      });
      expect(result).toEqual({
        data: [],
        meta: expect.objectContaining({
          limit: 100,
          hasMore: false,
          nextCursor: null,
        }),
      });
      expect(prisma.course_materials.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            class_id: 'class-x',
            AND: [
              {
                OR: [
                  {
                    AND: [
                      { class_id: { in: ['class-a'] } },
                      {
                        visibility: { in: ['students_only', 'public'] },
                      },
                    ],
                  },
                ],
              },
            ],
          }),
        }),
      );
    });

    it('dedupes class ids and skips null class_sections', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 's1' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { class_sections: { class_id: 'class-a' } },
        { class_sections: { class_id: 'class-a' } },
        { class_sections: null },
        { class_sections: { class_id: null } },
      ]);
      prisma.course_materials.findMany.mockResolvedValue([]);

      await service.listDetailed({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['student'],
      });
      const where = prisma.course_materials.findMany.mock.calls[0][0].where;
      expect(where.AND[0].OR).toEqual([
        {
          AND: [
            { class_id: { in: ['class-a'] } },
            { visibility: { in: ['students_only', 'public'] } },
          ],
        },
      ]);
    });

    it('returns a course-only material for an actively enrolled tertiary student', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'student-course-tag' });
      prisma.student_enrollments.findMany.mockResolvedValue([]);
      prisma.student_course_enrollments.findMany.mockResolvedValue([
        { course_id: 'course-enrolled-tag' },
      ]);
      prisma.course_materials.findMany.mockResolvedValue([
        {
          ...sampleRow,
          id: 'course-material-tag',
          class_id: null,
          course_id: 'course-enrolled-tag',
        },
      ]);

      const result = await service.listDetailed({
        tenantId: 't1',
        userId: 'tertiary-user-tag',
        userRoles: ['student'],
      });

      expect(result.data).not.toHaveLength(0);
      expect(result.data[0].id).toBe('course-material-tag');
      const where = prisma.course_materials.findMany.mock.calls[0][0].where;
      expect(where.AND[0].OR).toContainEqual({
        AND: [
          {
            class_id: null,
            course_id: { in: ['course-enrolled-tag'] },
          },
          { visibility: { in: ['students_only', 'public'] } },
        ],
      });
      expect(prisma.student_course_enrollments.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          student_id: { in: ['student-course-tag'] },
          status: { in: ['active', 'enrolled'] },
        },
        select: { course_id: true },
      });
    });
  });

  describe('listRawForClass (gated raw rows)', () => {
    it('staff get the class with no visibility restriction', async () => {
      prisma.course_materials.findMany.mockResolvedValue([sampleRow]);
      await service.listRawForClass({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['teacher'],
        classId: 'class-a',
      });
      const where = prisma.course_materials.findMany.mock.calls[0][0].where;
      expect(where).toEqual({
        tenant_id: 't1',
        class_id: 'class-a',
        AND: [{ OR: [{}] }],
      });
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('a student enrolled in the class only sees published rows', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 's1' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { class_sections: { class_id: 'class-a' } },
      ]);
      prisma.course_materials.findMany.mockResolvedValue([sampleRow]);
      await service.listRawForClass({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['student'],
        classId: 'class-a',
      });
      const where = prisma.course_materials.findMany.mock.calls[0][0].where;
      expect(where.class_id).toBe('class-a');
      expect(where.AND[0].OR).toEqual([
        {
          AND: [
            { class_id: { in: ['class-a'] } },
            { visibility: { in: ['students_only', 'public'] } },
          ],
        },
      ]);
      expect(JSON.stringify(where.AND[0].OR)).not.toContain('private');
    });

    it('returns [] for a class the student is NOT enrolled in (no leak)', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 's1' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { class_sections: { class_id: 'class-a' } },
      ]);
      prisma.course_materials.findMany.mockResolvedValue([]);
      const result = await service.listRawForClass({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['student'],
        classId: 'class-x',
      });
      expect(result).toEqual({
        data: [],
        meta: expect.objectContaining({
          limit: 100,
          hasMore: false,
          nextCursor: null,
        }),
      });
      expect(prisma.course_materials.findMany).toHaveBeenCalledTimes(1);
    });
  });

  describe('listRawForCourses (gated raw rows)', () => {
    it('staff query by course ids with no visibility/class restriction', async () => {
      prisma.course_materials.findMany.mockResolvedValue([sampleRow]);
      await service.listRawForCourses({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['admin'],
        courseIds: ['c1', 'c2'],
      });
      const where = prisma.course_materials.findMany.mock.calls[0][0].where;
      expect(where).toEqual({
        tenant_id: 't1',
        course_id: { in: ['c1', 'c2'] },
        AND: [{ OR: [{}] }],
      });
    });

    it('a student is constrained to enrolled classes AND published rows', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 's1' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { class_sections: { class_id: 'class-a' } },
      ]);
      prisma.course_materials.findMany.mockResolvedValue([]);
      await service.listRawForCourses({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['student'],
        courseIds: ['c1'],
      });
      const where = prisma.course_materials.findMany.mock.calls[0][0].where;
      expect(where.course_id).toEqual({ in: ['c1'] });
      expect(where.AND[0].OR).toEqual([
        {
          AND: [
            { class_id: { in: ['class-a'] } },
            { visibility: { in: ['students_only', 'public'] } },
          ],
        },
      ]);
    });

    it('returns [] when a non-staff caller has no enrollments', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      const result = await service.listRawForCourses({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['student'],
        courseIds: ['c1'],
      });
      expect(result).toEqual({
        data: [],
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      });
      expect(prisma.course_materials.findMany).not.toHaveBeenCalled();
    });

    it('returns a page envelope: limit+1 probe, count() on the same where, and a continuation cursor', async () => {
      const rows = Array.from({ length: 101 }, (_, i) => ({
        ...sampleRow,
        id: `m${String(i).padStart(3, '0')}`,
        course_id: 'c1',
      }));
      prisma.course_materials.findMany.mockResolvedValue(rows);
      prisma.course_materials.count.mockResolvedValue(150);
      const page = await service.listRawForCourses({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['admin'],
        courseIds: ['c1', 'c2'],
        limit: 100,
      });
      const findArgs = prisma.course_materials.findMany.mock.calls[0][0];
      expect(findArgs.take).toBe(101);
      expect(findArgs.orderBy).toEqual([
        { course_id: 'asc' },
        { display_order: 'asc' },
        { id: 'asc' },
      ]);
      expect(prisma.course_materials.count.mock.calls[0][0].where).toEqual(
        findArgs.where,
      );
      expect(page.data).toHaveLength(100);
      expect(page.meta).toMatchObject({
        total: 150,
        limit: 100,
        hasMore: true,
      });
      expect(page.meta.nextCursor).toEqual(expect.any(String));
    });

    it('continues from the cursor of the previous page without skipping the first unseen row', async () => {
      const rows = Array.from({ length: 101 }, (_, i) => ({
        ...sampleRow,
        id: `m${String(i).padStart(3, '0')}`,
        course_id: 'c1',
      }));
      prisma.course_materials.findMany.mockResolvedValue(rows);
      prisma.course_materials.count.mockResolvedValue(101);
      const first = await service.listRawForCourses({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['admin'],
        courseIds: ['c1'],
        limit: 100,
      });
      prisma.course_materials.findMany.mockResolvedValue([rows[100]]);
      await service.listRawForCourses({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['admin'],
        courseIds: ['c1'],
        limit: 100,
        after: first.meta.nextCursor!,
      });
      const secondArgs = prisma.course_materials.findMany.mock.calls[1][0];
      expect(secondArgs.cursor).toEqual({ id: 'm100' });
      expect(secondArgs.skip).toBe(0);
    });
  });

  it('maps non-null material fields through unchanged', async () => {
    prisma.course_materials.findMany.mockResolvedValue([
      {
        ...sampleRow,
        material_type: 'video',
        visibility: 'public',
        display_order: 3,
      },
    ]);
    const result = await service.listDetailed({
      tenantId: 't1',
      userId: 'u1',
      userRoles: ['principal'],
    });
    expect(result.data[0].material_type).toBe('video');
    expect(result.data[0].display_order).toBe(3);
  });
});
