import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { TeacherLmsDashboardController } from './teacher-lms-dashboard.controller';
import { TeacherLmsDashboardService } from './teacher-lms-dashboard.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('TeacherLmsDashboardController', () => {
  let controller: TeacherLmsDashboardController;

  const mockService = {
    dashboardStats: jest.fn(),
    recentAssignments: jest.fn(),
    materialsWithCourses: jest.fn(),
  };

  const req = { user: { sub: 'user-1' } } as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TeacherLmsDashboardController],
      providers: [
        { provide: TeacherLmsDashboardService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TeacherLmsDashboardController);
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('dashboard delegates with req.user.sub', () => {
    mockService.dashboardStats.mockReturnValue('stats');
    expect(controller.dashboard(req)).toBe('stats');
    expect(mockService.dashboardStats).toHaveBeenCalledWith('user-1');
  });

  it('recentAssignments forwards sub + limit', () => {
    mockService.recentAssignments.mockReturnValue('recent');
    expect(controller.recentAssignments({ limit: 8 }, req)).toBe('recent');
    expect(mockService.recentAssignments).toHaveBeenCalledWith('user-1', 8);
  });

  it('recentAssignments forwards undefined limit when omitted', () => {
    controller.recentAssignments({}, req);
    expect(mockService.recentAssignments).toHaveBeenCalledWith(
      'user-1',
      undefined,
    );
  });

  it('materialsWithCourses delegates with req.user.sub', () => {
    mockService.materialsWithCourses.mockReturnValue('mats');
    expect(controller.materialsWithCourses(req, { page: 3, limit: 25 })).toBe(
      'mats',
    );
    expect(mockService.materialsWithCourses).toHaveBeenCalledWith('user-1', {
      skip: 50,
      take: 25,
    });
  });

  it('fails closed without an authenticated actor, calling no service', () => {
    const anonymous = { user: {} } as AuthenticatedRequest;
    expect(() => controller.dashboard(anonymous)).toThrow(
      UnauthorizedException,
    );
    expect(() => controller.recentAssignments({}, anonymous)).toThrow(
      UnauthorizedException,
    );
    expect(() => controller.materialsWithCourses(anonymous, {})).toThrow(
      UnauthorizedException,
    );
    expect(mockService.dashboardStats).not.toHaveBeenCalled();
    expect(mockService.recentAssignments).not.toHaveBeenCalled();
    expect(mockService.materialsWithCourses).not.toHaveBeenCalled();
  });
});
