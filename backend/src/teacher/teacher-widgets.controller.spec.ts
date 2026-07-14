import { Test, TestingModule } from '@nestjs/testing';
import { TeacherWidgetsController } from './teacher-widgets.controller';
import { TeacherWidgetsService } from './teacher-widgets.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('TeacherWidgetsController', () => {
  let controller: TeacherWidgetsController;

  const mockService = {
    classPerformance: jest.fn(),
    gradingTasks: jest.fn(),
    upcomingClasses: jest.fn(),
  };

  const req = { user: { sub: 'user-1' } } as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TeacherWidgetsController],
      providers: [{ provide: TeacherWidgetsService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TeacherWidgetsController);
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('classPerformance delegates with req.user.sub', () => {
    mockService.classPerformance.mockReturnValue('perf');
    expect(controller.classPerformance(req)).toBe('perf');
    expect(mockService.classPerformance).toHaveBeenCalledWith('user-1');
  });

  it('gradingTasks delegates with req.user.sub', () => {
    mockService.gradingTasks.mockReturnValue('tasks');
    expect(controller.gradingTasks(req)).toBe('tasks');
    expect(mockService.gradingTasks).toHaveBeenCalledWith('user-1');
  });

  it('upcomingClasses delegates with req.user.sub', () => {
    mockService.upcomingClasses.mockReturnValue('classes');
    expect(controller.upcomingClasses(req)).toBe('classes');
    expect(mockService.upcomingClasses).toHaveBeenCalledWith('user-1');
  });
});
