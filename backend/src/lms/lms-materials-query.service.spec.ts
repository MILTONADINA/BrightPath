import { Test, TestingModule } from '@nestjs/testing';
import { LmsMaterialsQueryService } from './lms-materials-query.service';
import { PrismaService } from '../prisma/prisma.service';

describe('LmsMaterialsQueryService', () => {
  let service: LmsMaterialsQueryService;
  let prisma: {
    course_materials: { findMany: jest.Mock };
    students: { findFirst: jest.Mock };
    student_enrollments: { findMany: jest.Mock };
  };

  const sampleRow = {
    id: 'm1',
    title: 'Lecture',
    material_type: null,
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
            course_materials: { findMany: jest.fn() },
            students: { findFirst: jest.fn() },
            student_enrollments: { findMany: jest.fn() },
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

      expect(result).toHaveLength(1);
      // default fallbacks applied
      expect(result[0].type).toBe('document');
      expect(result[0].visibility).toBe('public');
      const where = prisma.course_materials.findMany.mock.calls[0][0].where;
      expect(where).toEqual({ tenant_id: 't1' });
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
      expect(where).toEqual({ tenant_id: 't1', class_id: 'class-9' });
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
      expect(where.visibility).toEqual({
        in: ['students_only', 'public'],
      });
      expect(where.class_id).toEqual({ in: ['class-a', 'class-b'] });
      // crucial: 'private' is NOT in the allowed visibility set
      expect(where.visibility.in).not.toContain('private');
    });

    it('returns [] when the student has no enrollments', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 's1' });
      prisma.student_enrollments.findMany.mockResolvedValue([]);

      const result = await service.listDetailed({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['student'],
      });
      expect(result).toEqual([]);
      expect(prisma.course_materials.findMany).not.toHaveBeenCalled();
    });

    it('returns [] when no student row resolves for the user', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      const result = await service.listDetailed({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['student'],
      });
      expect(result).toEqual([]);
    });

    it('returns [] when userId is missing', async () => {
      const result = await service.listDetailed({
        tenantId: 't1',
        userId: undefined,
        userRoles: ['student'],
      });
      expect(result).toEqual([]);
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
      expect(where.visibility).toEqual({ in: ['students_only', 'public'] });
    });

    it('returns [] when a student requests a class they are NOT enrolled in', async () => {
      mockEnrollment(['class-a']);

      const result = await service.listDetailed({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['student'],
        classId: 'class-x',
      });
      expect(result).toEqual([]);
      expect(prisma.course_materials.findMany).not.toHaveBeenCalled();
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
      expect(where.class_id).toEqual({ in: ['class-a'] });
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
    expect(result[0].type).toBe('video');
    expect(result[0].order).toBe(3);
  });
});
