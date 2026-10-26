import { Test, TestingModule } from '@nestjs/testing';
import { LmsReadsService } from './lms-reads.service';
import { PrismaService } from '../prisma/prisma.service';

const D = new Date('2026-01-01T00:00:00.000Z');

function materialRow(over: Record<string, unknown> = {}) {
  return {
    id: 'm1',
    tenant_id: 't1',
    organization_id: 'org1',
    course_id: 'c1',
    subject_id: null,
    class_id: null,
    title: 'Chapter 1',
    description: null,
    material_type: 'document',
    file_url: null,
    external_url: null,
    file_size_bytes: BigInt(2048),
    duration_seconds: null,
    uploaded_by: 'u1',
    visibility: 'students_only',
    display_order: 1,
    created_at: D,
    updated_at: D,
    ...over,
  };
}

describe('LmsReadsService', () => {
  let service: LmsReadsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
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
      course_materials: { findMany: jest.fn() },
      material_progress: { findMany: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LmsReadsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(LmsReadsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('listMaterials', () => {
    function enrollStudent(classIds: string[]) {
      prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
      prisma.student_enrollments.findMany.mockResolvedValue(
        classIds.map((classId) => ({ class_sections: { class_id: classId } })),
      );
    }

    it('returns [] when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.listMaterials('u1', {}, ['teacher'])).toEqual([]);
      expect(prisma.course_materials.findMany).not.toHaveBeenCalled();
    });

    it('pages the read: skip/take from the caller, default 100, never 1000', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.course_materials.findMany.mockResolvedValue([]);
      await service.listMaterials('u1', {}, ['teacher']);
      expect(prisma.course_materials.findMany.mock.calls[0][0]).toMatchObject({
        skip: 0,
        take: 100,
      });
      await service.listMaterials('u1', {}, ['teacher'], {
        skip: 40,
        take: 20,
      });
      expect(prisma.course_materials.findMany.mock.calls[1][0]).toMatchObject({
        skip: 40,
        take: 20,
      });
    });

    it('orders with an id tiebreaker so pages never duplicate or skip rows', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.course_materials.findMany.mockResolvedValue([]);
      await service.listMaterials('u1', {}, ['teacher']);
      expect(prisma.course_materials.findMany.mock.calls[0][0].orderBy).toEqual(
        [{ display_order: 'asc' }, { created_at: 'desc' }, { id: 'asc' }],
      );
    });

    it('tenant-wide staff see private materials with filters applied', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.course_materials.findMany.mockResolvedValue([materialRow()]);
      const out = await service.listMaterials(
        'u1',
        { courseId: 'c1', subjectId: 's1', classId: 'cl1' },
        ['teacher'],
      );
      const where = prisma.course_materials.findMany.mock.calls[0][0].where;
      expect(where).toEqual({
        tenant_id: 't1',
        course_id: 'c1',
        subject_id: 's1',
        class_id: 'cl1',
        AND: [{ OR: [{}] }],
      });
      expect(out[0]).toMatchObject({ id: 'm1', file_size_bytes: 2048 });
    });

    it('an enrolled student only sees published material in their classes', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      enrollStudent(['class-a']);
      prisma.course_materials.findMany.mockResolvedValue([
        materialRow({
          id: 'enrolled-material',
          class_id: 'class-a',
          file_size_bytes: null,
          visibility: null,
        }),
      ]);
      const out = await service.listMaterials('u1', {}, ['student']);
      const where = prisma.course_materials.findMany.mock.calls[0][0].where;
      expect(where.AND[0].OR).toEqual([
        {
          AND: [
            { class_id: { in: ['class-a'] } },
            { visibility: { in: ['students_only', 'public'] } },
          ],
        },
      ]);
      expect(out).toHaveLength(1);
      expect(out[0]).toMatchObject({
        id: 'enrolled-material',
        class_id: 'class-a',
        file_size_bytes: null,
        visibility: 'students_only',
      });
    });

    it('rejects a student-supplied class filter outside their enrolment', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      enrollStudent(['class-a']);
      prisma.course_materials.findMany.mockResolvedValue([]);

      const out = await service.listMaterials(
        'student-user',
        { classId: 'class-b' },
        ['student'],
      );

      expect(out).toEqual([]);
      expect(prisma.course_materials.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 't1',
            class_id: 'class-b',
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
          },
        }),
      );
    });

    it('allows a linked parent to read published material for the child class', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.student_guardians.findMany.mockResolvedValue([
        { student_id: 'child-1' },
      ]);
      prisma.student_enrollments.findMany.mockResolvedValue([
        { class_sections: { class_id: 'child-class' } },
      ]);
      prisma.course_materials.findMany.mockResolvedValue([
        materialRow({ id: 'child-material', class_id: 'child-class' }),
      ]);

      const out = await service.listMaterials('parent-user', {}, ['parent']);

      expect(prisma.student_guardians.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          guardians: { user_id: 'parent-user', tenant_id: 't1' },
          students: { tenant_id: 't1', deleted_at: null },
        },
        select: { student_id: true },
      });
      const where = prisma.course_materials.findMany.mock.calls[0][0].where;
      expect(where).toEqual({
        tenant_id: 't1',
        AND: [
          {
            OR: [
              {
                AND: [
                  { class_id: { in: ['child-class'] } },
                  { visibility: { in: ['students_only', 'public'] } },
                ],
              },
            ],
          },
        ],
      });
      expect(out).toHaveLength(1);
      expect(out[0]).toMatchObject({
        id: 'child-material',
        class_id: 'child-class',
      });
    });

    it('lets a linked parent read a child course-only material', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.student_guardians.findMany.mockResolvedValue([
        { student_id: 'course-child-tag' },
      ]);
      prisma.student_enrollments.findMany.mockResolvedValue([]);
      prisma.student_course_enrollments.findMany.mockResolvedValue([
        { course_id: 'parent-course-tag' },
      ]);
      prisma.course_materials.findMany.mockResolvedValue([
        materialRow({
          id: 'parent-course-material-tag',
          class_id: null,
          course_id: 'parent-course-tag',
        }),
      ]);

      const result = await service.listMaterials('parent-user', {}, ['parent']);

      expect(result).not.toHaveLength(0);
      expect(result[0].id).toBe('parent-course-material-tag');
      expect(
        prisma.course_materials.findMany.mock.calls[0][0].where.AND[0].OR,
      ).toContainEqual({
        AND: [
          {
            class_id: null,
            course_id: { in: ['parent-course-tag'] },
          },
          { visibility: { in: ['students_only', 'public'] } },
        ],
      });
    });

    it.each([
      ['nurse', 'nurse-user'],
      [undefined, 'roleless-user'],
    ])(
      'fails closed for %s callers without a learner relationship',
      async (role, userId) => {
        prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
        const out = await service.listMaterials(userId, {}, role ? [role] : []);
        expect(out).toEqual([]);
        expect(prisma.course_materials.findMany).toHaveBeenCalledTimes(0);
      },
    );

    it('preserves tenant-wide private material access for school admins', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.course_materials.findMany.mockResolvedValue([
        materialRow({ id: 'admin-private', visibility: 'private' }),
      ]);

      const out = await service.listMaterials('school-admin', {}, [
        'school_admin',
      ]);

      expect(prisma.course_materials.findMany).toHaveBeenCalledTimes(1);
      expect(prisma.course_materials.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 't1',
        AND: [{ OR: [{}] }],
      });
      expect(out).toHaveLength(1);
      expect(out[0]).toMatchObject({
        id: 'admin-private',
        // A legacy 'private' row is reported in the closed vocabulary.
        visibility: 'draft',
      });
    });

    it('does not let TEACHER@school-A expose private material to STUDENT@school-B', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'teacher', organization_id: 'school-a' },
        { role: 'student', organization_id: 'school-b' },
      ]);
      prisma.students.findFirst.mockResolvedValue({ id: 'student-school-b' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { class_sections: { class_id: 'class-school-b' } },
      ]);
      prisma.course_materials.findMany.mockResolvedValue([]);

      await service.listMaterials('dual-role-user', {}, ['teacher', 'student']);

      const branches =
        prisma.course_materials.findMany.mock.calls[0][0].where.AND[0].OR;
      expect(branches).toEqual([
        { organization_id: { in: ['school-a'] } },
        {
          AND: [
            { class_id: { in: ['class-school-b'] } },
            { visibility: { in: ['students_only', 'public'] } },
          ],
        },
      ]);
      expect(branches).not.toContainEqual({
        organization_id: { in: ['school-b'] },
      });
    });
  });

  describe('studentProgress', () => {
    const STUDENT_ROWS = [{ role: 'student', organization_id: 'org1' }];

    beforeEach(() => {
      prisma.students.findFirst.mockResolvedValue({
        id: 'stud1',
        organization_id: 'org1',
        profile_id: 'u1',
      });
      prisma.course_materials.findMany.mockResolvedValue([{ id: 'm1' }]);
    });

    it('returns [] when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.studentProgress('u1', 'stud1')).toEqual([]);
    });

    it('lists progress for a student without a course filter', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.material_progress.findMany.mockResolvedValue([
        {
          id: 'p1',
          student_id: 'stud1',
          material_id: 'm1',
          completed: true,
          progress_percent: 100,
          time_spent_seconds: 60,
          last_accessed_at: D,
          updated_at: D,
        },
      ]);
      const out = await service.studentProgress(
        'u1',
        'stud1',
        undefined,
        STUDENT_ROWS,
      );
      const where = prisma.material_progress.findMany.mock.calls[0][0].where;
      expect(where).toEqual({
        tenant_id: 't1',
        student_id: 'stud1',
        material_id: { in: ['m1'] },
      });
      expect(out[0]).toMatchObject({
        id: 'p1',
        material_id: 'm1',
        progress_percent: 100,
        last_accessed_at: D.toISOString(),
      });
    });

    it('INV-TRUTH-004 exhausts all student-progress pages', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      const progressRow = (index: number) => ({
        id: `progress-${index.toString().padStart(4, '0')}`,
        student_id: 'stud1',
        material_id: `material-${index.toString().padStart(4, '0')}`,
        completed: true,
        progress_percent: 100,
        time_spent_seconds: 60,
        last_accessed_at: D,
        updated_at: D,
      });
      const firstPage = Array.from({ length: 1000 }, (_, index) =>
        progressRow(index),
      );
      const tail = progressRow(1000);
      prisma.material_progress.findMany
        .mockResolvedValueOnce(firstPage)
        .mockResolvedValueOnce([tail]);

      const result = await service.studentProgress(
        'u1',
        'stud1',
        undefined,
        STUDENT_ROWS,
      );

      expect(result).toHaveLength(1001);
      expect(result).toContainEqual(
        expect.objectContaining({
          id: 'progress-1000',
          material_id: 'material-1000',
        }),
      );
      expect(prisma.material_progress.findMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          cursor: { id: firstPage[999].id },
          skip: 1,
        }),
      );
    });

    it('narrows to a course via its material ids', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.course_materials.findMany.mockResolvedValue([
        { id: 'm1' },
        { id: 'm2' },
      ]);
      prisma.material_progress.findMany.mockResolvedValue([]);
      await service.studentProgress('u1', 'stud1', 'c1', STUDENT_ROWS);
      const where = prisma.material_progress.findMany.mock.calls[0][0].where;
      expect(where.material_id).toEqual({ in: ['m1', 'm2'] });
    });

    it('INV-TRUTH-004 exhausts course-material pages before narrowing progress', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      const firstPage = Array.from({ length: 1000 }, (_, index) => ({
        id: `material-${index.toString().padStart(4, '0')}`,
      }));
      const tail = { id: 'material-tail' };
      prisma.course_materials.findMany
        .mockResolvedValueOnce(firstPage)
        .mockResolvedValueOnce([tail]);
      prisma.material_progress.findMany.mockImplementation(
        async (args: { where: { material_id?: { in: string[] } } }) =>
          args.where.material_id?.in.includes(tail.id)
            ? [
                {
                  id: 'progress-tail',
                  student_id: 'stud1',
                  material_id: tail.id,
                  completed: true,
                  progress_percent: 100,
                  time_spent_seconds: 60,
                  last_accessed_at: D,
                  updated_at: D,
                },
              ]
            : [],
      );

      const result = await service.studentProgress(
        'u1',
        'stud1',
        'c1',
        STUDENT_ROWS,
      );

      expect(result).toEqual([
        expect.objectContaining({
          id: 'progress-tail',
          material_id: 'material-tail',
        }),
      ]);
      expect(prisma.course_materials.findMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          cursor: { id: firstPage[999].id },
          skip: 1,
        }),
      );
    });

    it('short-circuits to [] when the course has no materials', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.course_materials.findMany.mockResolvedValue([]);
      expect(
        await service.studentProgress('u1', 'stud1', 'c1', STUDENT_ROWS),
      ).toEqual([]);
      expect(prisma.material_progress.findMany).not.toHaveBeenCalled();
    });

    it('falls back to updated_at and 0 percent when fields are null', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.material_progress.findMany.mockResolvedValue([
        {
          id: 'p2',
          student_id: 'stud1',
          material_id: 'm3',
          completed: false,
          progress_percent: null,
          time_spent_seconds: 0,
          last_accessed_at: null,
          updated_at: D,
        },
      ]);
      const out = await service.studentProgress(
        'u1',
        'stud1',
        undefined,
        STUDENT_ROWS,
      );
      expect(out[0]).toMatchObject({
        progress_percent: 0,
        last_accessed_at: D.toISOString(),
      });
    });
  });
});
