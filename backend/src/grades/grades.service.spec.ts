import { Test, TestingModule } from '@nestjs/testing';
import { GradesService } from './grades.service';
import { PrismaService } from '../prisma/prisma.service';

describe('GradesService', () => {
  let service: GradesService;

  const mockPrismaService = {
    grade: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
    },
    gradebookEntry: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<GradesService>(GradesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('recordGrade', () => {
    it('should record a grade for a student', async () => {
      const gradeDto = {
        studentId: 'student-123',
        subjectId: 'subject-123',
        assessmentId: 'assessment-123',
        score: 85,
        maxScore: 100,
      };

      const createdGrade = { id: '1', ...gradeDto, letterGrade: 'B' };
      mockPrismaService.gradebookEntry.create.mockResolvedValue(createdGrade);

      const result = await service.recordGrade(gradeDto);

      expect(result.score).toBe(85);
      expect(result.letterGrade).toBe('B');
    });
  });

  describe('calculateLetterGrade', () => {
    it('should return A for 90-100', () => {
      expect(service.calculateLetterGrade(95)).toBe('A');
      expect(service.calculateLetterGrade(90)).toBe('A');
    });

    it('should return B for 80-89', () => {
      expect(service.calculateLetterGrade(85)).toBe('B');
      expect(service.calculateLetterGrade(80)).toBe('B');
    });

    it('should return C for 70-79', () => {
      expect(service.calculateLetterGrade(75)).toBe('C');
    });

    it('should return D for 60-69', () => {
      expect(service.calculateLetterGrade(65)).toBe('D');
    });

    it('should return F for below 60', () => {
      expect(service.calculateLetterGrade(55)).toBe('F');
      expect(service.calculateLetterGrade(0)).toBe('F');
    });
  });

  describe('getStudentGrades', () => {
    it('should return all grades for a student', async () => {
      const mockGrades = [
        { id: '1', subjectId: 'math', score: 85, letterGrade: 'B' },
        { id: '2', subjectId: 'science', score: 92, letterGrade: 'A' },
      ];

      mockPrismaService.gradebookEntry.findMany.mockResolvedValue(mockGrades);

      const result = await service.getStudentGrades('student-123');

      expect(result).toHaveLength(2);
    });

    it('should filter by term', async () => {
      const mockGrades = [
        { id: '1', subjectId: 'math', score: 85, termId: 'term-1' },
      ];

      mockPrismaService.gradebookEntry.findMany.mockResolvedValue(mockGrades);

      const result = await service.getStudentGrades('student-123', {
        termId: 'term-1',
      });

      expect(result).toHaveLength(1);
    });
  });

  describe('calculateGPA', () => {
    it('should calculate GPA correctly', async () => {
      const mockGrades = [
        { score: 95, credits: 3 }, // A = 4.0
        { score: 85, credits: 3 }, // B = 3.0
        { score: 75, credits: 3 }, // C = 2.0
      ];

      mockPrismaService.gradebookEntry.findMany.mockResolvedValue(mockGrades);

      const gpa = await service.calculateGPA('student-123');

      expect(gpa).toBeCloseTo(3.0, 1);
    });
  });

  describe('getClassRankings', () => {
    it('should return students ranked by average score', async () => {
      const mockStudentAverages = [
        { studentId: 'student-1', averageScore: 92 },
        { studentId: 'student-2', averageScore: 88 },
        { studentId: 'student-3', averageScore: 95 },
      ];

      const result = await service.getClassRankings('class-123');

      expect(result[0].rank).toBe(1);
    });
  });
});
