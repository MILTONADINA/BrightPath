import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { TeacherStatsController } from './teacher-stats.controller';
import { TeacherStatsService } from './teacher-stats.service';
import { GradesTeacherResolverService } from '../grades/grades-teacher-resolver.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { APP_ROLES, AppRole } from '../auth/app-roles';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('TeacherStatsController', () => {
  let controller: TeacherStatsController;

  const mockService = { getAssignmentStats: jest.fn() };
  const mockResolver = {
    isSameStaff: jest.fn(),
    assertCrossTeacherScope: jest.fn(),
  };

  const makeReq = (
    tenantId?: string,
    userRoles: AppRole[] = [APP_ROLES.TEACHER],
    sub = 'user-1',
  ): AuthenticatedRequest =>
    ({
      user: { sub },
      tenantId,
      userRoles,
      authorizedRoles: userRoles,
    }) as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TeacherStatsController],
      providers: [
        { provide: TeacherStatsService, useValue: mockService },
        { provide: GradesTeacherResolverService, useValue: mockResolver },
      ],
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

  it('delegates assignment-stats for a TEACHER viewing their OWN stats', async () => {
    const stats = { total: 5, graded: 2, pending: 1, submitted: 3, overdue: 1 };
    mockResolver.isSameStaff.mockResolvedValue(true);
    mockService.getAssignmentStats.mockResolvedValue(stats);

    const result = await controller.getAssignmentStats(
      'teacher-7',
      makeReq('tenant-1', [APP_ROLES.TEACHER]),
    );

    expect(mockResolver.isSameStaff).toHaveBeenCalledWith(
      'user-1',
      'teacher-7',
      'tenant-1',
    );
    expect(mockService.getAssignmentStats).toHaveBeenCalledWith(
      'teacher-7',
      'tenant-1',
    );
    expect(result).toBe(stats);
  });

  it('forbids a plain TEACHER from reading a COLLEAGUE’s stats', async () => {
    mockResolver.isSameStaff.mockResolvedValue(false);

    await expect(
      controller.getAssignmentStats(
        'other-teacher',
        makeReq('tenant-1', [APP_ROLES.TEACHER]),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(mockService.getAssignmentStats).not.toHaveBeenCalled();
  });

  it.each([
    APP_ROLES.ADMIN,
    APP_ROLES.SCHOOL_ADMIN,
    APP_ROLES.PRINCIPAL,
    APP_ROLES.HOD,
  ])(
    'allows %s to read ANY teacher without self-scope resolution',
    async (role) => {
      const stats = { total: 1 };
      mockService.getAssignmentStats.mockResolvedValue(stats);

      const result = await controller.getAssignmentStats(
        'any-teacher',
        makeReq('tenant-1', [role]),
      );

      expect(mockResolver.isSameStaff).not.toHaveBeenCalled();
      expect(mockResolver.assertCrossTeacherScope).toHaveBeenCalledWith(
        'user-1',
        'any-teacher',
        'tenant-1',
      );
      expect(mockService.getAssignmentStats).toHaveBeenCalledWith(
        'any-teacher',
        'tenant-1',
      );
      expect(result).toBe(stats);
    },
  );

  it('does not use an unrelated assigned HOD role when TEACHER authorized the route', async () => {
    mockResolver.isSameStaff.mockResolvedValue(false);
    const req = {
      user: { sub: 'user-1' },
      tenantId: 'tenant-1',
      userRoles: [APP_ROLES.TEACHER, APP_ROLES.HOD],
      authorizedRoles: [APP_ROLES.TEACHER],
    } as AuthenticatedRequest;

    await expect(
      controller.getAssignmentStats('other-teacher', req as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(mockResolver.assertCrossTeacherScope).not.toHaveBeenCalled();
  });

  it('falls back to JWT tenant_id then empty tenant when none on request', async () => {
    mockResolver.isSameStaff.mockResolvedValue(true);
    mockService.getAssignmentStats.mockResolvedValue({});

    const req = {
      user: { sub: 'user-1' },
      userRoles: [APP_ROLES.TEACHER],
    } as AuthenticatedRequest;
    await expect(
      Promise.resolve().then(() =>
        controller.getAssignmentStats('teacher-7', req),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(mockService.getAssignmentStats).not.toHaveBeenCalled();
  });
});
