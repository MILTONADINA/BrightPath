import { Test, TestingModule } from '@nestjs/testing';
import { JobQueueController } from './job-queue.controller';
import { JobDrainService } from './job-drain.service';
import { ProvisioningCleanupService } from './provisioning-cleanup.service';
import { ProvisioningAttemptReconciliationService } from './provisioning-attempt-reconciliation.service';

// Authorization is enforced by CronSecretGuard (see cron-secret.guard.spec.ts);
// this spec covers the controller's delegation to JobDrainService.
describe('JobQueueController', () => {
  let controller: JobQueueController;
  const drain = jest.fn();
  const repairPending = jest.fn();
  const reconcilePending = jest.fn();

  beforeEach(async () => {
    jest.clearAllMocks();
    drain.mockResolvedValue({ processed: 2, failed: 0, remaining: 0 });
    repairPending.mockResolvedValue({ repaired: 1, failed: 0, remaining: 0 });
    reconcilePending.mockResolvedValue({
      reconciled: 1,
      failed: 0,
      remaining: 0,
    });

    const module: TestingModule = await Test.createTestingModule({
      controllers: [JobQueueController],
      providers: [
        { provide: JobDrainService, useValue: { drain } },
        {
          provide: ProvisioningAttemptReconciliationService,
          useValue: { reconcilePending },
        },
        {
          provide: ProvisioningCleanupService,
          useValue: { repairPending },
        },
      ],
    }).compile();

    controller = module.get<JobQueueController>(JobQueueController);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates to the drain service and returns its summary', async () => {
    const result = await controller.drain();
    expect(drain).toHaveBeenCalledTimes(1);
    expect(reconcilePending).toHaveBeenCalledWith(50);
    expect(repairPending).toHaveBeenCalledWith(50);
    expect(reconcilePending.mock.invocationCallOrder[0]).toBeLessThan(
      repairPending.mock.invocationCallOrder[0],
    );
    expect(result).toEqual({ processed: 2, failed: 0, remaining: 0 });
  });
});
