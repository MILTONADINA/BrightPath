import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { TeacherService } from './teacher.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TeacherService', () => {
  let service: TeacherService;

  const mockPrismaService = {
    staff: {
      findFirst: jest.fn(),
    },
    timetable_entries: {
      findMany: jest.fn(),
      groupBy: jest.fn(),
      count: jest.fn(),
    },
    student_enrollments: {
      findMany: jest.fn(),
      count: jest.fn(),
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
    grades: {
      findMany: jest.fn(),
      upsert: jest.fn(),
      count: jest.fn(),
    },
    assessments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      deleteMany: jest.fn(),
    },
    terms: {
      findFirst: jest.fn(),
    },
    student_guardians: {
      findMany: jest.fn(),
    },
    guardians: {
      findMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TeacherService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<TeacherService>(TeacherService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getStaffRecord', () => {
    it('should return staff record for user', async () => {
      const mockStaff = { id: 'staff-1', user_id: 'user-1', profiles: { full_name: 'Mr. Smith' } };
      mockPrismaService.staff.findFirst.mockResolvedValue(mockStaff);

      const result = await service.getStaffRecord('user-1', 'tenant-1');

      expect(result).toEqual(mockStaff);
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'user-1', tenant_id: 'tenant-1', deleted_at: null },
        }),
      );
    });

    it('should return null when staff not found', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      const result = await service.getStaffRecord('user-1', 'tenant-1');

      expect(result).toBeNull();
    });
  });

  describe('getTeacherClasses', () => {
    it('should throw NotFoundException when teacher record not found', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(service.getTeacherClasses('user-1', 'tenant-1')).rejects.toThrow(NotFoundException);
    });

    it('should return distinct class-subject combinations for teacher', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'class-1',
          subject_id: 'subj-1',
          class_sections: { id: 'class-1', name: 'Form 1A', grade_levels: { name: 'Form 1' } },
          subjects: { id: 'subj-1', name: 'Mathematics', code: 'MATH' },
        },
      ]);

      const result = await service.getTeacherClasses('user-1', 'tenant-1');

      expect(result).toHaveLength(1);
      expect(result[0].subjects?.name).toBe('Mathematics');
    });
  });

  describe('createHomework', () => {
    it('should create a homework assignment', async () => {
      const homeworkData = {
        title: 'Chapter 5 Exercises',
        class_id: 'class-1',
        subject_id: 'subj-1',
        created_by: 'user-1',
        tenant_id: 'tenant-1',
      };
      const mockAssignment = { id: 'hw-1', ...homeworkData };
      mockPrismaService.lms_assignments.create.mockResolvedValue(mockAssignment);

      const result = await service.createHomework(homeworkData);

      expect(result.id).toBe('hw-1');
      expect(mockPrismaService.lms_assignments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ title: 'Chapter 5 Exercises', tenant_id: 'tenant-1' }),
        }),
      );
    });
  });

  describe('getCurrentTerm', () => {
    it('should return the current active term for tenant', async () => {
      const mockTerm = { id: 'term-1', name: 'Term 1', is_current: true };
      mockPrismaService.terms.findFirst.mockResolvedValue(mockTerm);

      const result = await service.getCurrentTerm('tenant-1');

      expect(result).toEqual(mockTerm);
      expect(mockPrismaService.terms.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ tenant_id: 'tenant-1' }) }),
      );
    });

    it('should return null when no current term exists', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue(null);

      const result = await service.getCurrentTerm('tenant-1');

      expect(result).toBeNull();
    });
  });

  describe('saveGrades', () => {
    it('should throw NotFoundException when assessment not found', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValue(null);

      await expect(
        service.saveGrades('assessment-1', [{ student_id: 'student-1', marks: 80 }], 'user-1', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when assessment is missing required fields', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValue({
        id: 'assessment-1',
        tenant_id: 'tenant-1',
        term_id: null,
        subject_id: null,
        class_section_id: null,
      });

      await expect(
        service.saveGrades('assessment-1', [{ student_id: 'student-1', marks: 80 }], 'user-1', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should upsert grades for each student', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValue({
        id: 'assessment-1',
        tenant_id: 'tenant-1',
        term_id: 'term-1',
        subject_id: 'subj-1',
        class_section_id: 'class-1',
        max_marks: 100,
      });
      // $transaction receives an array of PrismaPromise and resolves them
      mockPrismaService.$transaction.mockResolvedValue([{}, {}]);
      mockPrismaService.grades.upsert.mockResolvedValue({});

      const result = await service.saveGrades(
        'assessment-1',
        [
          { student_id: 'student-1', marks: 85, grade: 'A' },
          { student_id: 'student-2', marks: 60, grade: 'B' },
        ],
        'user-1',
        'tenant-1',
      );

      expect(result).toEqual({ success: true });
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
      // The transaction receives an array of 2 upsert PrismaPromises
      const transactionArg = mockPrismaService.$transaction.mock.calls[0][0];
      expect(transactionArg).toHaveLength(2);
    });
  });

  describe('getAssignmentStats', () => {
    it('should return assignment statistics for teacher', async () => {
      mockPrismaService.lms_assignments.count.mockResolvedValue(10);
      mockPrismaService.assignment_submissions.count
        .mockResolvedValueOnce(6)  // graded
        .mockResolvedValueOnce(4); // pending

      const result = await service.getAssignmentStats('user-1', 'tenant-1');

      expect(result.total).toBe(10);
      expect(result.graded).toBe(6);
      expect(result.pending).toBe(4);
    });
  });

  describe('getClassRoster', () => {
    it('should return student roster for a class', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        {
          id: 'enroll-1',
          student_id: 'student-1',
          students: {
            admission_number: 'ADM001',
            profiles: { full_name: 'Alice Johnson' },
          },
        },
      ]);

      const result = await service.getClassRoster('class-1', 'tenant-1');

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Alice Johnson');
      expect(result[0].admission_number).toBe('ADM001');
    });
  });
});
