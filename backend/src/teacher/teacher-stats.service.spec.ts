import { Test, TestingModule } from '@nestjs/testing';
import { TeacherStatsService } from './teacher-stats.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TeacherStatsService', () => {
  let service: TeacherStatsService;

  const mockPrisma = {
    staff: { findFirst: jest.fn() },
    lms_assignments: { count: jest.fn() },
    assignment_submissions: { count: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TeacherStatsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<TeacherStatsService>(TeacherStatsService);
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  it('returns zeroed stats when tenant is missing', async () => {
    const result = await service.getAssignmentStats('teacher-1', '');
    expect(result).toEqual({
      total: 0,
      graded: 0,
      pending: 0,
      submitted: 0,
      overdue: 0,
    });
    expect(mockPrisma.staff.findFirst).not.toHaveBeenCalled();
  });

  it('resolves staff.user_id and aggregates submission counts', async () => {
    mockPrisma.staff.findFirst.mockResolvedValue({ user_id: 'user-99' });
    mockPrisma.lms_assignments.count.mockResolvedValue(10);
    mockPrisma.assignment_submissions.count
      .mockResolvedValueOnce(4) // graded
      .mockResolvedValueOnce(3) // pending
      .mockResolvedValueOnce(6) // submitted
      .mockResolvedValueOnce(2); // overdue

    const result = await service.getAssignmentStats('staff-1', 'tenant-1');

    expect(result).toEqual({
      total: 10,
      graded: 4,
      pending: 3,
      submitted: 6,
      overdue: 2,
    });
    expect(mockPrisma.lms_assignments.count).toHaveBeenCalledWith({
      where: { created_by: 'user-99', tenant_id: 'tenant-1' },
    });
    // pending bucket = turned-in submissions awaiting grading (submitted/late),
    // not the phantom 'pending' status that is never written.
    expect(mockPrisma.assignment_submissions.count).toHaveBeenNthCalledWith(2, {
      where: {
        lms_assignments: {
          is: { created_by: 'user-99', tenant_id: 'tenant-1' },
        },
        status: { in: ['submitted', 'late'] },
      },
    });
  });

  it('falls back to the path param as the user id when no staff matches', async () => {
    mockPrisma.staff.findFirst.mockResolvedValue(null);
    mockPrisma.lms_assignments.count.mockResolvedValue(0);
    mockPrisma.assignment_submissions.count.mockResolvedValue(0);

    const result = await service.getAssignmentStats('user-only', 'tenant-1');

    expect(result).toEqual({
      total: 0,
      graded: 0,
      pending: 0,
      submitted: 0,
      overdue: 0,
    });
    expect(mockPrisma.lms_assignments.count).toHaveBeenCalledWith({
      where: { created_by: 'user-only', tenant_id: 'tenant-1' },
    });
  });
});
