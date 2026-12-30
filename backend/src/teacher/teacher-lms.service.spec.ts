import { Test, TestingModule } from '@nestjs/testing';
import { TeacherLmsService } from './teacher-lms.service';
import { PrismaService } from '../prisma/prisma.service';
import { staffedAt } from './teaching-assignee.spec-helper';

describe('TeacherLmsService', () => {
  let service: TeacherLmsService;

  const mockPrismaService = staffedAt(
    {
      $queryRaw: jest.fn(),
      user_roles: {
        findMany: jest.fn(),
      },
      lms_assignments: {
        findMany: jest.fn(),
        create: jest.fn(),
        count: jest.fn(),
      },
      assignment_submissions: {
        findMany: jest.fn(),
        count: jest.fn(),
      },
      course_materials: {
        count: jest.fn(),
      },
      // R12-04 sibling: createHomework now FK-validates class_id + subject_id.
      classes: {
        findFirst: jest.fn(),
      },
      subjects: {
        findFirst: jest.fn(),
      },
      staff: {
        findFirst: jest.fn(),
      },
      tenants: {
        findUnique: jest.fn(),
      },
      timetable_entries: {
        findMany: jest.fn(),
      },
      class_sections: {
        findFirst: jest.fn(),
      },
      class_subjects: {
        findMany: jest.fn(),
      },
    },
    'school-1',
  );

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TeacherLmsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<TeacherLmsService>(TeacherLmsService);
    // Default: the createHomework FK lookups resolve in-tenant (happy path).
    mockPrismaService.classes.findFirst.mockResolvedValue({
      id: 'class-1',
      organization_id: null,
    });
    mockPrismaService.subjects.findFirst.mockResolvedValue({ id: 'subj-1' });
    mockPrismaService.staff.findFirst.mockImplementation(({ where }) =>
      where.user_id === 'geography-teacher' ? { id: 'staff-geo' } : null,
    );
    mockPrismaService.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
    mockPrismaService.timetable_entries.findMany.mockResolvedValue([]);
    mockPrismaService.class_sections.findFirst.mockResolvedValue(null);
    mockPrismaService.class_subjects.findMany.mockResolvedValue([]);
    mockPrismaService.user_roles.findMany.mockImplementation(({ where }) => [
      {
        role: where.user_id === 'geography-teacher' ? 'teacher' : 'admin',
        organization_id: null,
      },
    ]);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getLMSStats', () => {
    it('should return LMS statistics', async () => {
      mockPrismaService.lms_assignments.count.mockResolvedValue(15);
      mockPrismaService.assignment_submissions.count
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(9);
      mockPrismaService.course_materials.count.mockResolvedValue(7);
      mockPrismaService.$queryRaw.mockResolvedValue([{ count: 4n }]);

      const result = await service.getLMSStats('user-1', 'tenant-1');

      expect(result.assignments).toBe(15);
      expect(result.pendingSubmissions).toBe(5);
      expect(result.gradedSubmissions).toBe(9);
      expect(result.forumPosts).toBe(4);
      expect(result.materials).toBe(7);
      expect(mockPrismaService.course_materials.count).toHaveBeenCalledWith({
        where: { uploaded_by: 'user-1', tenant_id: 'tenant-1' },
      });
    });

    // pendingSubmissions must count the un-graded post-submission states
    // ('submitted'/'late'), not a phantom 'pending' status that is never
    // written — the old filter always returned 0.
    it('counts submitted/late submissions as awaiting grading', async () => {
      mockPrismaService.lms_assignments.count.mockResolvedValue(3);
      mockPrismaService.assignment_submissions.count
        .mockResolvedValueOnce(4)
        .mockResolvedValueOnce(2);
      mockPrismaService.course_materials.count.mockResolvedValue(1);
      mockPrismaService.$queryRaw.mockResolvedValue([{ count: 3n }]);

      await service.getLMSStats('user-1', 'tenant-1');

      expect(
        mockPrismaService.assignment_submissions.count,
      ).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          lms_assignments: { created_by: 'user-1', tenant_id: 'tenant-1' },
          status: { in: ['submitted', 'late'] },
        },
      });
      expect(
        mockPrismaService.assignment_submissions.count,
      ).toHaveBeenNthCalledWith(2, {
        where: {
          tenant_id: 'tenant-1',
          lms_assignments: { created_by: 'user-1', tenant_id: 'tenant-1' },
          status: { in: ['graded', 'returned'] },
        },
      });
    });
  });

  describe('getTeacherAssignments', () => {
    it('should return assignments created by teacher', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([
        {
          id: 'hw-1',
          title: 'Chapter 1',
          classes: { name: 'Form 1A' },
          subjects: { name: 'Math' },
        },
      ]);

      const result = await service.getTeacherAssignments('user-1', 'tenant-1');

      expect(result).toHaveLength(1);
      expect(mockPrismaService.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { created_by: 'user-1', tenant_id: 'tenant-1' },
        }),
      );
    });
  });

  describe('getTeacherMaterials', () => {
    it('should return empty array', () => {
      const result = service.getTeacherMaterials('user-1');

      expect(result).toEqual([]);
    });
  });

  describe('getRecentAssignments', () => {
    it('should return recent assignments with default limit', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([
        { id: 'hw-1' },
      ]);

      const result = await service.getRecentAssignments('user-1', 'tenant-1');

      expect(result).toHaveLength(1);
      expect(mockPrismaService.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 5 }),
      );
    });

    it('should respect custom limit', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([]);

      await service.getRecentAssignments('user-1', 'tenant-1', 10);

      expect(mockPrismaService.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 10 }),
      );
    });

    // R9-19: clamp an oversized caller limit to 100.
    it('should clamp an oversized assignment limit down to 100', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([]);

      await service.getRecentAssignments('user-1', 'tenant-1', 99999999);

      expect(mockPrismaService.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100 }),
      );
    });
  });

  describe('getRecentSubmissions', () => {
    it('should return recent submissions', async () => {
      mockPrismaService.assignment_submissions.findMany.mockResolvedValue([
        {
          id: 'sub-1',
          lms_assignments: { title: 'HW1' },
          students: { profiles: { full_name: 'Alice' } },
        },
      ]);

      const result = await service.getRecentSubmissions('user-1', 'tenant-1');

      expect(result).toHaveLength(1);
    });

    // SECURITY: the embedded students row must be clamped to identity fields —
    // the bare `include` leaked the full students row (PII) to TEACHER/ADMIN.
    it('clamps the embedded students row to identity fields (no PII)', async () => {
      mockPrismaService.assignment_submissions.findMany.mockResolvedValue([]);

      await service.getRecentSubmissions('user-1', 'tenant-1');

      const arg =
        mockPrismaService.assignment_submissions.findMany.mock.calls[0][0];
      const studentsEmbed = arg.include.students;
      expect(studentsEmbed.select).toEqual({
        id: true,
        first_name: true,
        last_name: true,
        admission_number: true,
        profiles: { select: { full_name: true } },
      });
      // a narrow `select` (not `include`) — full-row leak would use include.
      expect(studentsEmbed.include).toBeUndefined();
      const banned = [
        'national_id',
        'date_of_birth',
        'guardian_email',
        'guardian_phone',
        'guardian_name',
        'special_needs',
        'notes',
        'address',
      ];
      for (const col of banned) {
        expect(studentsEmbed.select[col]).toBeUndefined();
      }
    });

    // R9-19: clamp an oversized caller limit to 100.
    it('should clamp an oversized submission limit down to 100', async () => {
      mockPrismaService.assignment_submissions.findMany.mockResolvedValue([]);

      await service.getRecentSubmissions('user-1', 'tenant-1', 99999999);

      expect(
        mockPrismaService.assignment_submissions.findMany,
      ).toHaveBeenCalledWith(expect.objectContaining({ take: 100 }));
    });

    it('should fall back to the default for a non-positive submission limit', async () => {
      mockPrismaService.assignment_submissions.findMany.mockResolvedValue([]);

      await service.getRecentSubmissions('user-1', 'tenant-1', 0);

      expect(
        mockPrismaService.assignment_submissions.findMany,
      ).toHaveBeenCalledWith(expect.objectContaining({ take: 10 }));
    });
  });

  describe('getHomework', () => {
    it('should return homework for teacher', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([
        { id: 'hw-1' },
      ]);

      const result = await service.getHomework('user-1', 'tenant-1');

      expect(result).toHaveLength(1);
    });

    it('should filter by classId when provided', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([]);

      await service.getHomework('user-1', 'tenant-1', 'class-1');

      expect(mockPrismaService.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ class_id: 'class-1' }),
        }),
      );
    });
  });

  describe('createHomework', () => {
    it('rejects a plain teacher creating homework for an unrelated class-subject pair', async () => {
      mockPrismaService.class_subjects.findMany.mockResolvedValue([]);
      mockPrismaService.lms_assignments.create.mockResolvedValue({
        id: 'phantom-homework',
      });

      await expect(
        service.createHomework({
          title: 'Phantom Mathematics Homework',
          class_id: 'form-4',
          subject_id: 'mathematics',
          created_by: 'geography-teacher',
          tenant_id: 'tenant-1',
          roles: ['teacher'],
        }),
      ).rejects.toThrow(
        'You can only modify an assessment for a class/subject you teach',
      );

      expect(mockPrismaService.lms_assignments.create).toHaveBeenCalledTimes(0);
    });

    it('preserves homework creation for the assigned class-subject teacher', async () => {
      mockPrismaService.class_subjects.findMany.mockResolvedValue([
        {
          class_section_id: 'section-form-4',
          subject_id: 'geography',
          class_sections: {
            id: 'section-form-4',
            class_id: 'form-4',
            classes: { organization_id: 'school-1', class_teacher_id: null },
          },
          subjects: { id: 'geography', name: 'Geography', code: 'GEO' },
        },
      ]);
      mockPrismaService.lms_assignments.create.mockResolvedValue({
        id: 'assigned-homework',
        title: 'Map Skills',
      });

      const result = await service.createHomework({
        title: 'Map Skills',
        class_id: 'form-4',
        subject_id: 'geography',
        created_by: 'geography-teacher',
        tenant_id: 'tenant-1',
        roles: ['teacher'],
      });

      expect(result).toEqual({ id: 'assigned-homework', title: 'Map Skills' });
      expect(mockPrismaService.class_subjects.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 'tenant-1',
            teacher_id: 'geography-teacher',
          }),
        }),
      );
      expect(mockPrismaService.lms_assignments.create).toHaveBeenCalledTimes(1);
      expect(
        mockPrismaService.lms_assignments.create.mock.calls[0][0].data,
      ).toMatchObject({
        class_id: 'form-4',
        subject_id: 'geography',
        created_by: 'geography-teacher',
      });
    });

    it('preserves tenant-wide homework creation for an admin', async () => {
      mockPrismaService.class_subjects.findMany.mockResolvedValue([]);
      mockPrismaService.lms_assignments.create.mockResolvedValue({
        id: 'admin-homework',
        title: 'Institution Exercise',
      });

      const result = await service.createHomework({
        title: 'Institution Exercise',
        class_id: 'form-4',
        subject_id: 'mathematics',
        created_by: 'admin-user',
        tenant_id: 'tenant-1',
        roles: ['admin'],
      });

      expect(result).toEqual({
        id: 'admin-homework',
        title: 'Institution Exercise',
      });
      expect(mockPrismaService.class_subjects.findMany).toHaveBeenCalledTimes(
        0,
      );
      expect(mockPrismaService.lms_assignments.create).toHaveBeenCalledTimes(1);
    });

    it('should create a homework assignment', async () => {
      const homeworkData = {
        title: 'Chapter 5 Exercises',
        class_id: 'class-1',
        subject_id: 'subj-1',
        created_by: 'user-1',
        tenant_id: 'tenant-1',
        roles: ['admin'],
      };
      const mockAssignment = { id: 'hw-1', ...homeworkData };
      mockPrismaService.lms_assignments.create.mockResolvedValue(
        mockAssignment,
      );

      const result = await service.createHomework(homeworkData);

      expect(result.id).toBe('hw-1');
      expect(mockPrismaService.lms_assignments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            title: 'Chapter 5 Exercises',
            tenant_id: 'tenant-1',
          }),
        }),
      );
    });

    it('should convert due_date string to Date when provided', async () => {
      mockPrismaService.lms_assignments.create.mockResolvedValue({ id: 'a1' });

      await service.createHomework({
        title: 'Homework 1',
        description: 'Do problems',
        class_id: 'cls-1',
        subject_id: 'sub-1',
        due_date: '2026-06-15',
        created_by: 'u1',
        tenant_id: 'tn1',
        roles: ['admin'],
      });

      expect(mockPrismaService.lms_assignments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            due_date: expect.any(Date),
          }),
        }),
      );
    });

    it('404s on a foreign-tenant class_id and never creates (R12-04 sibling)', async () => {
      mockPrismaService.classes.findFirst.mockResolvedValue(null);

      await expect(
        service.createHomework({
          title: 'HW',
          class_id: 'foreign-class',
          subject_id: 'subj-1',
          created_by: 'u1',
          tenant_id: 'tenant-1',
        }),
      ).rejects.toThrow('Class not found');
      expect(mockPrismaService.lms_assignments.create).not.toHaveBeenCalled();
    });

    it('404s on a foreign-tenant subject_id and never creates (R12-04 sibling)', async () => {
      mockPrismaService.subjects.findFirst.mockResolvedValue(null);

      await expect(
        service.createHomework({
          title: 'HW',
          class_id: 'class-1',
          subject_id: 'foreign-subj',
          created_by: 'u1',
          tenant_id: 'tenant-1',
        }),
      ).rejects.toThrow('Subject not found');
      expect(mockPrismaService.lms_assignments.create).not.toHaveBeenCalled();
    });
  });
});
