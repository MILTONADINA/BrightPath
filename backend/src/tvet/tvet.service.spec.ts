import { Test, TestingModule } from '@nestjs/testing';
import { TvetService } from './tvet.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TvetService', () => {
  let service: TvetService;

  const mockPrismaService = {
    tvetCourse: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    tvetEnrollment: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    tvetAssessment: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TvetService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<TvetService>(TvetService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createCourse', () => {
    it('should create a TVET course', async () => {
      const courseDto = {
        tenantId: 'tenant-123',
        name: 'Electrical Installation',
        code: 'EI-101',
        category: 'Technical',
        duration: '2 years',
        credits: 120,
      };

      mockPrismaService.tvetCourse.create.mockResolvedValue({
        id: '1',
        ...courseDto,
      });

      const result = await service.createCourse(courseDto);

      expect(result.name).toBe('Electrical Installation');
    });
  });

  describe('getCourses', () => {
    it('should return all TVET courses', async () => {
      const mockCourses = [
        { id: '1', name: 'Electrical Installation', category: 'Technical' },
        { id: '2', name: 'Plumbing', category: 'Technical' },
      ];

      mockPrismaService.tvetCourse.findMany.mockResolvedValue(mockCourses);

      const result = await service.getCourses('tenant-123');

      expect(result).toHaveLength(2);
    });
  });

  describe('enrollStudent', () => {
    it('should enroll a student in a TVET course', async () => {
      const enrollmentDto = {
        courseId: 'course-123',
        studentId: 'student-123',
        startDate: new Date('2025-01-01'),
      };

      mockPrismaService.tvetEnrollment.create.mockResolvedValue({
        id: '1',
        ...enrollmentDto,
        status: 'active',
      });

      const result = await service.enrollStudent(enrollmentDto);

      expect(result.status).toBe('active');
    });
  });

  describe('getCourseEnrollments', () => {
    it('should return all enrollments for a course', async () => {
      const mockEnrollments = [
        { studentId: 'stu-1', status: 'active' },
        { studentId: 'stu-2', status: 'active' },
        { studentId: 'stu-3', status: 'completed' },
      ];

      mockPrismaService.tvetEnrollment.findMany.mockResolvedValue(
        mockEnrollments,
      );

      const result = await service.getCourseEnrollments('course-123');

      expect(result).toHaveLength(3);
    });
  });

  describe('recordAssessment', () => {
    it('should record a practical assessment', async () => {
      const assessmentDto = {
        enrollmentId: 'enrollment-123',
        assessmentType: 'practical',
        score: 85,
        assessorId: 'instructor-123',
        date: new Date(),
      };

      mockPrismaService.tvetAssessment.create.mockResolvedValue({
        id: '1',
        ...assessmentDto,
      });

      const result = await service.recordAssessment(assessmentDto);

      expect(result.assessmentType).toBe('practical');
    });
  });

  describe('getStudentProgress', () => {
    it('should return student progress in a course', async () => {
      const mockAssessments = [
        { assessmentType: 'theory', score: 80 },
        { assessmentType: 'practical', score: 90 },
      ];

      mockPrismaService.tvetAssessment.findMany.mockResolvedValue(
        mockAssessments,
      );

      const progress = await service.getStudentProgress('enrollment-123');

      expect(progress.averageScore).toBe(85);
    });
  });

  describe('completeCourse', () => {
    it('should mark enrollment as completed', async () => {
      mockPrismaService.tvetEnrollment.update.mockResolvedValue({
        id: '1',
        status: 'completed',
        completionDate: new Date(),
      });

      const result = await service.completeCourse('enrollment-123');

      expect(result.status).toBe('completed');
    });
  });
});
