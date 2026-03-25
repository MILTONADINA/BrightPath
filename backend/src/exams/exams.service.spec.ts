import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { ExamsService } from './exams.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ExamsService', () => {
  let service: ExamsService;

  const mockPrismaService = {
    exam_sessions: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    exam_timetable_entries: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    exam_seating: {
      findMany: jest.fn(),
      createMany: jest.fn(),
      count: jest.fn(),
    },
    invigilator_assignments: {
      create: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    terms: {
      findMany: jest.fn(),
    },
    classes: {
      findMany: jest.fn(),
    },
    subjects: {
      findMany: jest.fn(),
    },
    class_sections: {
      findMany: jest.fn(),
    },
    assessments: {
      findMany: jest.fn(),
    },
    grades: {
      findMany: jest.fn(),
    },
    student_enrollments: {
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExamsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<ExamsService>(ExamsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createSession', () => {
    it('should create an exam session with draft status', async () => {
      const sessionData = {
        name: 'End of Term 1',
        tenant_id: 'tenant-1',
        academic_year_id: 'year-1',
        start_date: new Date('2025-03-01'),
        end_date: new Date('2025-03-15'),
      };
      const mockSession = { id: 'session-1', ...sessionData, status: 'draft', created_by: 'user-1' };
      mockPrismaService.exam_sessions.create.mockResolvedValue(mockSession);

      const result = await service.createSession(sessionData as any, 'user-1');

      expect(result.status).toBe('draft');
      expect(result.created_by).toBe('user-1');
      expect(mockPrismaService.exam_sessions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'draft', created_by: 'user-1' }),
        }),
      );
    });
  });

  describe('findAllSessions', () => {
    it('should return all exam sessions for a tenant', async () => {
      const mockSessions = [
        {
          id: 'session-1',
          name: 'End of Term 1',
          tenant_id: 'tenant-1',
          _count: { exam_timetable_entries: 5 },
        },
      ];
      mockPrismaService.exam_sessions.findMany.mockResolvedValue(mockSessions);

      const result = await service.findAllSessions('tenant-1');

      expect(result).toHaveLength(1);
      expect(result[0].exam_timetable_entries).toEqual({ count: 5 });
    });

    it('should filter by academic year when provided', async () => {
      mockPrismaService.exam_sessions.findMany.mockResolvedValue([]);

      await service.findAllSessions('tenant-1', 'year-1');

      expect(mockPrismaService.exam_sessions.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', academic_year_id: 'year-1' },
        }),
      );
    });
  });

  describe('findOneSession', () => {
    it('should return a session by id scoped to tenant', async () => {
      const mockSession = { id: 'session-1', name: 'End of Term 1', tenant_id: 'tenant-1' };
      mockPrismaService.exam_sessions.findFirst.mockResolvedValue(mockSession);

      const result = await service.findOneSession('session-1', 'tenant-1');

      expect(result).toEqual(mockSession);
      expect(mockPrismaService.exam_sessions.findFirst).toHaveBeenCalledWith({
        where: { id: 'session-1', tenant_id: 'tenant-1' },
      });
    });
  });

  describe('updateSession', () => {
    it('should update session when it belongs to tenant', async () => {
      const mockSession = { id: 'session-1', tenant_id: 'tenant-1', status: 'draft' };
      const mockUpdated = { ...mockSession, status: 'published' };
      mockPrismaService.exam_sessions.findFirst.mockResolvedValue(mockSession);
      mockPrismaService.exam_sessions.update.mockResolvedValue(mockUpdated);

      const result = await service.updateSession('session-1', 'tenant-1', { status: 'published' });

      expect(result.status).toBe('published');
    });

    it('should throw BadRequestException when session not found for tenant', async () => {
      mockPrismaService.exam_sessions.findFirst.mockResolvedValue(null);

      await expect(
        service.updateSession('session-1', 'tenant-2', { status: 'published' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getStatistics', () => {
    it('should return exam session statistics', async () => {
      mockPrismaService.exam_timetable_entries.findMany.mockResolvedValue([
        { id: 'entry-1' },
        { id: 'entry-2' },
      ]);
      mockPrismaService.exam_seating.count.mockResolvedValue(60);
      mockPrismaService.invigilator_assignments.count.mockResolvedValue(4);

      const result = await service.getStatistics('session-1', 'tenant-1');

      expect(result.totalExams).toBe(2);
      expect(result.totalCandidates).toBe(60);
      expect(result.totalInvigilators).toBe(4);
    });

    it('should return zero counts when no entries exist', async () => {
      mockPrismaService.exam_timetable_entries.findMany.mockResolvedValue([]);
      mockPrismaService.exam_seating.count.mockResolvedValue(0);
      mockPrismaService.invigilator_assignments.count.mockResolvedValue(0);

      const result = await service.getStatistics('session-1', 'tenant-1');

      expect(result.totalExams).toBe(0);
      expect(result.totalCandidates).toBe(0);
    });
  });

  describe('assignInvigilator', () => {
    it('should create an invigilator assignment', async () => {
      const assignmentData = {
        exam_timetable_entry_id: 'entry-1',
        staff_id: 'staff-1',
        room: 'Room A',
        tenant_id: 'tenant-1',
      };
      const mockAssignment = { id: 'assign-1', ...assignmentData, role: 'invigilator' };
      mockPrismaService.invigilator_assignments.create.mockResolvedValue(mockAssignment);

      const result = await service.assignInvigilator(assignmentData);

      expect(result.role).toBe('invigilator');
      expect(mockPrismaService.invigilator_assignments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ role: 'invigilator' }),
        }),
      );
    });
  });

  describe('getExamReportStats', () => {
    it('should return null when no assessments exist', async () => {
      mockPrismaService.assessments.findMany.mockResolvedValue([]);

      const result = await service.getExamReportStats('tenant-1', 'term-1');

      expect(result).toBeNull();
    });

    it('should return null when no grades exist', async () => {
      mockPrismaService.assessments.findMany.mockResolvedValue([{ id: 'a-1', max_marks: 100 }]);
      mockPrismaService.grades.findMany.mockResolvedValue([]);

      const result = await service.getExamReportStats('tenant-1', 'term-1');

      expect(result).toBeNull();
    });

    it('should calculate pass rate correctly', async () => {
      mockPrismaService.assessments.findMany.mockResolvedValue([{ id: 'a-1', max_marks: 100 }]);
      mockPrismaService.grades.findMany.mockResolvedValue([
        { marks_obtained: 70, assessment_id: 'a-1' },
        { marks_obtained: 40, assessment_id: 'a-1' },
        { marks_obtained: 55, assessment_id: 'a-1' },
        { marks_obtained: 80, assessment_id: 'a-1' },
      ]);

      const result = await service.getExamReportStats('tenant-1', 'term-1');

      expect(result).not.toBeNull();
      expect(result!.totalStudents).toBe(4);
      expect(result!.passed).toBe(3);
      expect(result!.failed).toBe(1);
      expect(result!.passRate).toBe(75);
    });
  });
});
