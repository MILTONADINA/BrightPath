import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { TeacherActivityController } from './teacher-activity.controller';
import { TeacherActivityService } from './teacher-activity.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('TeacherActivityController', () => {
  let controller: TeacherActivityController;

  const mockService = { getFeed: jest.fn() };

  const makeReq = (tenantId?: string): AuthenticatedRequest =>
    ({
      user: { sub: 'user-1' },
      tenantId,
    }) as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TeacherActivityController],
      providers: [{ provide: TeacherActivityService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<TeacherActivityController>(
      TeacherActivityController,
    );
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates with tenant + provided limit/offset', async () => {
    const feed = [{ id: 'log-1' }];
    mockService.getFeed.mockResolvedValue(feed);

    const result = await controller.getActivityFeed(makeReq('tenant-1'), {
      limit: 5,
      offset: 3,
    });

    expect(mockService.getFeed).toHaveBeenCalledWith(
      'user-1',
      'tenant-1',
      5,
      3,
    );
    expect(result).toBe(feed);
  });

  it('refuses with 403 when the JWT carries no tenant_id', async () => {
    mockService.getFeed.mockResolvedValue([]);
    await expect(
      Promise.resolve().then(() =>
        controller.getActivityFeed(makeReq(undefined), {}),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(mockService.getFeed).not.toHaveBeenCalled();
  });
});
