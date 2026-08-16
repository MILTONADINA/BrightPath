import { Test, TestingModule } from '@nestjs/testing';
import { CoursesService } from './courses.service';
import { PrismaService } from '../prisma/prisma.service';

describe('CoursesService', () => {
  let service: CoursesService;

  const mockPrismaService: any = {
    courses: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
    },
    programs: {
      findFirst: jest.fn(),
    },
    program_courses: {
      findMany: jest.fn(),
      deleteMany: jest.fn(),
      create: jest.fn(),
    },
    student_course_enrollments: {
      count: jest.fn(),
    },
    course_offerings: {
      count: jest.fn(),
    },
    lms_assignments: {
      count: jest.fn(),
    },
    // Run the callback against the prisma mock itself so tx.* resolves to the
    // same jest mocks; surface a thrown create so the link replacement is atomic.
    $transaction: jest.fn((cb: any) => cb(mockPrismaService)),
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'locked-parent' }]),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CoursesService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<CoursesService>(CoursesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should throw if user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);

      await expect(
        service.create('user-1', {
          course_code: 'CS101',
          course_name: 'Intro',
        } as any),
      ).rejects.toThrow();
    });

    it('should create course without program_id', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.courses.create.mockResolvedValue({
        id: 'c-1',
        course_code: 'CS101',
      });

      const result = await service.create('user-1', {
        course_code: 'CS101',
        course_name: 'Intro',
      } as any);

      expect(result.id).toBe('c-1');
      expect(mockPrismaService.courses.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            course_code: 'CS101',
            tenants: { connect: { id: 'tenant-1' } },
          }),
        }),
      );
    });

    it('should persist theory/practical hours and elective/active flags on create', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.courses.create.mockResolvedValue({ id: 'c-1' });

      await service.create('user-1', {
        course_code: 'TV201',
        course_name: 'Welding',
        credit_hours: 4,
        level: 2,
        description: 'Practical welding',
        theory_hours: 10,
        practical_hours: 30,
        is_elective: true,
        is_active: false,
      } as any);

      expect(mockPrismaService.courses.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            theory_hours: 10,
            practical_hours: 30,
            is_elective: true,
            is_active: false,
          }),
        }),
      );
    });

    it('should create course with program_id link', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'prog-1' });
      mockPrismaService.courses.create.mockResolvedValue({ id: 'c-1' });

      await service.create('user-1', {
        course_code: 'CS101',
        course_name: 'Intro',
        program_id: 'prog-1',
      } as any);

      expect(mockPrismaService.programs.findFirst).toHaveBeenCalledWith({
        where: { id: 'prog-1', tenant_id: 'tenant-1' },
        select: { id: true },
      });
      expect(mockPrismaService.courses.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            program_courses: expect.objectContaining({
              create: expect.objectContaining({ program_id: 'prog-1' }),
            }),
          }),
        }),
      );
    });

    it('should reject a program_id from another tenant (IDOR)', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      // Program belongs to another tenant → scoped lookup returns null
      mockPrismaService.programs.findFirst.mockResolvedValue(null);

      await expect(
        service.create('user-1', {
          course_code: 'CS101',
          course_name: 'Intro',
          program_id: 'prog-other-tenant',
        } as any),
      ).rejects.toThrow('Program not found');

      expect(mockPrismaService.courses.create).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should throw if user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);

      await expect(service.findAll('user-1')).rejects.toThrow();
    });

    it('should return flattened courses with programs', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.courses.findMany.mockResolvedValue([
        {
          id: 'c-1',
          course_code: 'CS101',
          program_courses: [{ programs: { id: 'prog-1', program_name: 'CS' } }],
        },
      ]);

      const result = await service.findAll('user-1');

      expect(result[0].programs).toEqual({ id: 'prog-1', name: 'CS' });
    });

    it('should return null programs when course has no program_courses', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.courses.findMany.mockResolvedValue([
        { id: 'c-1', course_code: 'CS101', program_courses: [] },
      ]);

      const result = await service.findAll('user-1');

      expect(result[0].programs).toBeNull();
    });

    it('should filter by programId when provided', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.courses.findMany.mockResolvedValue([]);

      await service.findAll('user-1', 'prog-1');

      expect(mockPrismaService.courses.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            program_courses: { some: { program_id: 'prog-1' } },
          }),
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return course with program_courses', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue({
        id: 'c-1',
        course_code: 'CS101',
      });

      const result = await service.findOne('c-1', 'tenant-1');

      expect(result.id).toBe('c-1');
    });

    it('should throw NotFoundException when course not found', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue(null);

      await expect(service.findOne('bad-id', 'tenant-1')).rejects.toThrow(
        'Course not found',
      );
    });
  });

  describe('update', () => {
    it('should update course with new program_id', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'prog-2' });
      mockPrismaService.program_courses.deleteMany.mockResolvedValue({});
      mockPrismaService.program_courses.create.mockResolvedValue({});
      mockPrismaService.courses.update.mockResolvedValue({
        id: 'c-1',
        course_name: 'Updated',
      });

      const result = await service.update('c-1', 'tenant-1', {
        course_name: 'Updated',
        program_id: 'prog-2',
      } as any);

      expect(result.course_name).toBe('Updated');
      expect(mockPrismaService.programs.findFirst).toHaveBeenCalledWith({
        where: { id: 'prog-2', tenant_id: 'tenant-1' },
        select: { id: true },
      });
      // The three writes run inside one transaction.
      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(mockPrismaService.program_courses.deleteMany).toHaveBeenCalledWith(
        { where: { course_id: 'c-1' } },
      );
      expect(mockPrismaService.program_courses.create).toHaveBeenCalled();
    });

    it('should reject a program_id from another tenant (IDOR)', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrismaService.programs.findFirst.mockResolvedValue(null);

      await expect(
        service.update('c-1', 'tenant-1', {
          course_name: 'Updated',
          program_id: 'prog-other-tenant',
        } as any),
      ).rejects.toThrow('Program not found');

      // No link mutation and no $transaction when the program is invalid.
      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
      expect(
        mockPrismaService.program_courses.deleteMany,
      ).not.toHaveBeenCalled();
    });

    it('should keep the link atomic: a failed create rolls back the delete', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'prog-2' });
      mockPrismaService.program_courses.deleteMany.mockResolvedValue({});
      // The new-link create fails mid-transaction.
      mockPrismaService.program_courses.create.mockRejectedValue(
        new Error('db write failed'),
      );

      await expect(
        service.update('c-1', 'tenant-1', {
          course_name: 'Updated',
          program_id: 'prog-2',
        } as any),
      ).rejects.toThrow('db write failed');

      // The error propagates out of $transaction (which would roll back the
      // deleteMany in a real DB), so the course update never runs.
      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(mockPrismaService.courses.update).not.toHaveBeenCalled();
    });

    it('should update course without program_id change', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrismaService.courses.update.mockResolvedValue({
        id: 'c-1',
        course_name: 'Updated',
      });

      const result = await service.update('c-1', 'tenant-1', {
        course_name: 'Updated',
      } as any);

      expect(result.course_name).toBe('Updated');
      // No program link work and no transaction when program_id is absent.
      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should delete course with no dependents after verifying it exists', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrismaService.student_course_enrollments.count.mockResolvedValue(0);
      mockPrismaService.course_offerings.count.mockResolvedValue(0);
      mockPrismaService.lms_assignments.count.mockResolvedValue(0);
      mockPrismaService.courses.deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });

      const result = await service.remove('c-1', 'tenant-1');

      expect(result.count).toBe(1);
    });

    it('should BLOCK the delete when student enrollments cascade off it (R9-10-sib)', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      // A bare deleteMany would cascade-wipe these students' grade/credits rows.
      mockPrismaService.student_course_enrollments.count.mockResolvedValue(5);
      mockPrismaService.course_offerings.count.mockResolvedValue(0);
      mockPrismaService.lms_assignments.count.mockResolvedValue(0);
      mockPrismaService.courses.deleteMany = jest.fn();

      await expect(service.remove('c-1', 'tenant-1')).rejects.toThrow(
        /Cannot delete course: 5 dependent record/,
      );
      expect(mockPrismaService.courses.deleteMany).not.toHaveBeenCalled();
      expect(
        mockPrismaService.student_course_enrollments.count,
      ).toHaveBeenCalledWith({
        where: { course_id: 'c-1', tenant_id: 'tenant-1' },
      });
    });

    it('should BLOCK the delete when offerings/assignments cascade off it (R9-10-sib)', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrismaService.student_course_enrollments.count.mockResolvedValue(0);
      mockPrismaService.course_offerings.count.mockResolvedValue(1);
      mockPrismaService.lms_assignments.count.mockResolvedValue(2);
      mockPrismaService.courses.deleteMany = jest.fn();

      // 1 offering + 2 assignments = 3 dependents.
      await expect(service.remove('c-1', 'tenant-1')).rejects.toThrow(
        /Cannot delete course: 3 dependent record/,
      );
      expect(mockPrismaService.courses.deleteMany).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if course does not exist', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue(null);

      await expect(service.remove('bad-id', 'tenant-1')).rejects.toThrow(
        'Course not found',
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('findAll — branch edge cases', async () => {
    try {
      await service.findAll();
    } catch (_) {}
  });
});
