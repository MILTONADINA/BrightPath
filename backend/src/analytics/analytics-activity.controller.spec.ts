import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsActivityController } from './analytics-activity.controller';
import { ActivityFeedService } from './activity-feed.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('AnalyticsActivityController', () => {
  let controller: AnalyticsActivityController;

  const mockService = { getTenantFeed: jest.fn() };
  const mockUser = { userId: 'user-1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AnalyticsActivityController],
      providers: [{ provide: ActivityFeedService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AnalyticsActivityController>(
      AnalyticsActivityController,
    );
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates to the service with provided limit/offset', async () => {
    const feed = [{ id: 'log-1' }];
    mockService.getTenantFeed.mockResolvedValue(feed);

    const result = await controller.getActivityFeed(mockUser, {
      limit: 5,
      offset: 10,
    });

    expect(mockService.getTenantFeed).toHaveBeenCalledWith('user-1', 5, 10);
    expect(result).toBe(feed);
  });

  it('applies defaults when query params are absent', async () => {
    mockService.getTenantFeed.mockResolvedValue([]);

    const result = await controller.getActivityFeed(mockUser, {});

    expect(mockService.getTenantFeed).toHaveBeenCalledWith('user-1', 20, 0);
    expect(result).toEqual([]);
  });

  it('propagates a tagged feed outage through the API boundary', async () => {
    mockService.getTenantFeed.mockRejectedValue(
      new Error('activity API unavailable R101'),
    );

    await expect(controller.getActivityFeed(mockUser, {})).rejects.toThrow(
      'activity API unavailable R101',
    );
  });

  it('restricts the tenant-wide feed to leadership (excludes TEACHER)', () => {
    const roles = new Reflector().get<string[]>(
      ROLES_KEY,
      AnalyticsActivityController.prototype.getActivityFeed,
    );
    expect(roles).toEqual([
      UserRole.ADMIN,
      UserRole.PRINCIPAL,
      UserRole.SCHOOL_ADMIN,
    ]);
    expect(roles).not.toContain(UserRole.TEACHER);
  });
});
