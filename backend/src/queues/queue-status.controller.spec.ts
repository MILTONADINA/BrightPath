import { Test, TestingModule } from '@nestjs/testing';
import { QueueStatusController } from './queue-status.controller';
import { QueueStatusService } from './queue-status.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

// Authorization is enforced by SupabaseGuard + RolesGuard; this spec covers the
// controller's tenant-aware delegation to QueueStatusService.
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
    const req = { user: { sub: 'u1', tenant_id: 'tenant-1' } } as never;
    const result = await controller.getStatus(req);
    expect(getStatus).toHaveBeenCalledWith('tenant-1');
    expect(result).toBe(snapshot);
  });

  it('passes undefined tenant for platform-level callers', async () => {
    const req = { user: { sub: 'u1' } } as never;
    await controller.getStatus(req);
    expect(getStatus).toHaveBeenCalledWith(undefined);
  });
});
