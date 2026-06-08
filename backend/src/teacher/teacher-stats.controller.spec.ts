import { Test, TestingModule } from '@nestjs/testing';
import { TeacherStatsController } from './teacher-stats.controller';
import { TeacherStatsService } from './teacher-stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('TeacherStatsController', () => {
  let controller: TeacherStatsController;

  const mockService = { getAssignmentStats: jest.fn() };

  const makeReq = (tenantId?: string): AuthenticatedRequest =>
    ({ user: { sub: 'user-1' }, tenantId }) as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TeacherStatsController],
      providers: [{ provide: TeacherStatsService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<TeacherStatsController>(TeacherStatsController);
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates assignment-stats with teacherId + tenant from JWT', async () => {
    const stats = { total: 5, graded: 2, pending: 1, submitted: 3, overdue: 1 };
    mockService.getAssignmentStats.mockResolvedValue(stats);

    const result = await controller.getAssignmentStats(
      'teacher-7',
      makeReq('tenant-1'),
    );

    expect(mockService.getAssignmentStats).toHaveBeenCalledWith(
      'teacher-7',
      'tenant-1',
    );
    expect(result).toBe(stats);
  });

  it('falls back to empty tenant when JWT has none', async () => {
    mockService.getAssignmentStats.mockResolvedValue({});
    await controller.getAssignmentStats('teacher-7', makeReq(undefined));
    expect(mockService.getAssignmentStats).toHaveBeenCalledWith(
      'teacher-7',
      '',
    );
  });
});
