import { Test, TestingModule } from '@nestjs/testing';
import { GradesTeacherPerformanceService } from './grades-teacher-performance.service';
import { GradesTeacherResolverService } from './grades-teacher-resolver.service';
import { PrismaService } from '../prisma/prisma.service';

describe('GradesTeacherPerformanceService', () => {
  let service: GradesTeacherPerformanceService;

  const mockPrisma = {
    grades: { groupBy: jest.fn() },
    student_enrollments: { groupBy: jest.fn() },
  };
  const mockResolver = {
    resolveStaffId: jest.fn(),
    getTeacherClassSubjects: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesTeacherPerformanceService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: GradesTeacherResolverService, useValue: mockResolver },
      ],
    }).compile();

    service = module.get<GradesTeacherPerformanceService>(
      GradesTeacherPerformanceService,
    );
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  it('returns [] when tenant missing', async () => {
    expect(await service.getClassPerformance('t', '')).toEqual([]);
    expect(mockResolver.resolveStaffId).not.toHaveBeenCalled();
  });

  it('returns [] when staff not resolved', async () => {
    mockResolver.resolveStaffId.mockResolvedValue(null);
    expect(await service.getClassPerformance('t', 'tenant-1')).toEqual([]);
  });

  it('returns [] when no class/subject pairs', async () => {
    mockResolver.resolveStaffId.mockResolvedValue('staff-1');
    mockResolver.getTeacherClassSubjects.mockResolvedValue([]);
    expect(await service.getClassPerformance('t', 'tenant-1')).toEqual([]);
  });

  it('builds a performance row with average and pass rate', async () => {
    mockResolver.resolveStaffId.mockResolvedValue('staff-1');
    mockResolver.getTeacherClassSubjects.mockResolvedValue([
      {
        class_section_id: 'cs-1',
        subject_id: 'su-1',
        class_sections: { name: 'Form 1A' },
        subjects: { name: 'Math' },
      },
    ]);
    // R73-18: groupBy batching — grades.groupBy called twice (avg+total, then
    // pass-count), student_enrollments.groupBy once.
    mockPrisma.grades.groupBy
      .mockResolvedValueOnce([
        {
          class_section_id: 'cs-1',
          subject_id: 'su-1',
          _avg: { percentage: 68.5 },
          _count: { _all: 24 }, // totalGraded
        },
      ])
      .mockResolvedValueOnce([
        { class_section_id: 'cs-1', subject_id: 'su-1', _count: { _all: 18 } }, // passCount
      ]);
    mockPrisma.student_enrollments.groupBy.mockResolvedValue([
      { class_section_id: 'cs-1', _count: { _all: 30 } },
    ]);

    const result = await service.getClassPerformance('user-1', 'tenant-1');

    expect(result).toEqual([
      {
        classId: 'cs-1',
        className: 'Form 1A',
        subjectName: 'Math',
        averageScore: 68.5,
        studentCount: 30,
        passRate: 75,
      },
    ]);
  });

  it('defaults average/pass rate to 0 with no grades and null relations', async () => {
    mockResolver.resolveStaffId.mockResolvedValue('staff-1');
    mockResolver.getTeacherClassSubjects.mockResolvedValue([
      {
        class_section_id: 'cs-9',
        subject_id: 'su-9',
        class_sections: null,
        subjects: null,
      },
    ]);
    // R73-18: no grades / no enrollments → empty groups.
    mockPrisma.grades.groupBy
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    mockPrisma.student_enrollments.groupBy.mockResolvedValue([]);

    const result = await service.getClassPerformance('user-1', 'tenant-1');

    expect(result).toEqual([
      {
        classId: 'cs-9',
        className: '',
        subjectName: '',
        averageScore: 0,
        studentCount: 0,
        passRate: 0,
      },
    ]);
  });
});
