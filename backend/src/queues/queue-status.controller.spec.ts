import { Test, TestingModule } from '@nestjs/testing';
import { QueueStatusController } from './queue-status.controller';
import { QueueStatusService } from './queue-status.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { APP_ROLES } from '../auth/app-roles';

// Authorization is enforced by SupabaseGuard + RolesGuard; this spec covers the
// controller's delegation of BOTH authorization inputs (tenant + normalized
// roles) to QueueStatusService, which decides the scope fail-closed.
describe('QueueStatusController', () => {
  let controller: QueueStatusController;
  const getStatus = jest.fn();

  const snapshot = {
    pending: 3,
    processing: 1,
    failed: 2,
    recentFailures: [
      {
        id: 'job-1',
        queue: 'sms',
        name: 'send-sms',
        attempts: 3,
        last_error: 'gateway timeout',
        updated_at: new Date('2026-06-11T00:00:00Z'),
      },
    ],
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    getStatus.mockResolvedValue(snapshot);

    const module: TestingModule = await Test.createTestingModule({
      controllers: [QueueStatusController],
      providers: [{ provide: QueueStatusService, useValue: { getStatus } }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<QueueStatusController>(QueueStatusController);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('scopes the status to the caller tenant and returns the snapshot', async () => {
    const req = {
      user: { sub: 'u1', tenant_id: 'tenant-1' },
      userRoles: [APP_ROLES.ADMIN],
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as never;
    const result = await controller.getStatus(req);
    expect(getStatus).toHaveBeenCalledWith({
      tenantId: 'tenant-1',
      roles: [APP_ROLES.ADMIN],
      userId: 'u1',
      organizationScope: { tenantWide: true, organizationIds: [] },
    });
    expect(result).toBe(snapshot);
  });

  // The controller must NOT collapse a tenant-less caller into "global scope".
  // It forwards the roles so the service can deny a non-platform-admin.
  it('forwards the caller roles for a tenant-less caller', async () => {
    const req = {
      user: { sub: 'u1' },
      userRoles: [APP_ROLES.ADMIN],
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as never;
    await controller.getStatus(req);
    expect(getStatus).toHaveBeenCalledWith({
      tenantId: undefined,
      roles: [APP_ROLES.ADMIN],
      userId: 'u1',
      organizationScope: { tenantWide: true, organizationIds: [] },
    });
  });

  it('forwards platform_admin for the legitimate global-view caller', async () => {
    const req = {
      user: { sub: 'u-platform' },
      userRoles: [APP_ROLES.PLATFORM_ADMIN],
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as never;
    await controller.getStatus(req);
    expect(getStatus).toHaveBeenCalledWith({
      tenantId: undefined,
      roles: [APP_ROLES.PLATFORM_ADMIN],
      userId: 'u-platform',
      organizationScope: { tenantWide: true, organizationIds: [] },
    });
  });

  it('never invents a role set when RolesGuard attached none', async () => {
    const req = { user: { sub: 'u1' } } as never;
    await controller.getStatus(req);
    expect(getStatus).toHaveBeenCalledWith({
      tenantId: undefined,
      roles: undefined,
      userId: 'u1',
      organizationScope: undefined,
    });
  });
});
