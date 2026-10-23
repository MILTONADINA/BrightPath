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
  const tenantWideReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    organizationScope: { tenantWide: true, organizationIds: [] },
  } as never;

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

  it('delegates to the service with the provided limit and cursor', async () => {
    const feed = [{ id: 'log-1' }];
    mockService.getTenantFeed.mockResolvedValue(feed);

    const result = await controller.getActivityFeed(
      { limit: 5, after: 'cur' },
      tenantWideReq,
    );

    expect(mockService.getTenantFeed).toHaveBeenCalledWith(
      'tenant-1',
      { limit: 5, after: 'cur' },
      undefined,
      undefined,
    );
    expect(result).toBe(feed);
  });

  it('applies defaults when query params are absent', async () => {
    mockService.getTenantFeed.mockResolvedValue([]);

    const result = await controller.getActivityFeed({}, tenantWideReq);

    expect(mockService.getTenantFeed).toHaveBeenCalledWith(
      'tenant-1',
      { limit: undefined, after: undefined },
      undefined,
      undefined,
    );
    expect(result).toEqual([]);
  });

  it('forwards the server-side search term', async () => {
    mockService.getTenantFeed.mockResolvedValue({ data: [], meta: {} });
    await controller.getActivityFeed({ search: 'fees' }, tenantWideReq);
    expect(mockService.getTenantFeed).toHaveBeenCalledWith(
      'tenant-1',
      { limit: undefined, after: undefined },
      'fees',
      undefined,
    );
  });

  it('forwards a canonical action category for pre-pagination filtering', async () => {
    mockService.getTenantFeed.mockResolvedValue({ data: [], meta: {} });
    await controller.getActivityFeed({ category: 'payments' }, tenantWideReq);
    expect(mockService.getTenantFeed).toHaveBeenCalledWith(
      'tenant-1',
      { limit: undefined, after: undefined },
      undefined,
      'payments',
    );
  });

  it('propagates a tagged feed outage through the API boundary', async () => {
    mockService.getTenantFeed.mockRejectedValue(
      new Error('activity API unavailable R101'),
    );

    await expect(controller.getActivityFeed({}, tenantWideReq)).rejects.toThrow(
      'activity API unavailable R101',
    );
  });

  it('rejects a school-scoped leader before reading raw audit changes', async () => {
    const schoolReq = {
      user: { sub: 'user-1', tenant_id: 'tenant-1' },
      organizationScope: {
        tenantWide: false,
        organizationIds: ['school-a'],
      },
    } as never;

    await expect(controller.getActivityFeed({}, schoolReq)).rejects.toThrow(
      /tenant-wide authority/i,
    );
    expect(mockService.getTenantFeed).not.toHaveBeenCalled();
  });

  it('fails closed with 403 when the JWT carries no tenant', async () => {
    const noTenantReq = {
      user: { sub: 'user-1' },
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as never;

    await expect(controller.getActivityFeed({}, noTenantReq)).rejects.toThrow(
      'Tenant context required',
    );
    expect(mockService.getTenantFeed).not.toHaveBeenCalled();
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
