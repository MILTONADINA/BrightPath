import { Test, TestingModule } from '@nestjs/testing';
import { JobQueueController } from './job-queue.controller';
import { JobDrainService } from './job-drain.service';
import { ProvisioningCleanupService } from './provisioning-cleanup.service';
import { ProvisioningAttemptReconciliationService } from './provisioning-attempt-reconciliation.service';
import { BulkImportProcessorService } from '../import/bulk-import-processor.service';

// Authorization is enforced by CronSecretGuard (see cron-secret.guard.spec.ts);
// this spec covers the controller's delegation to JobDrainService.
describe('JobQueueController', () => {
  let controller: JobQueueController;
  const drain = jest.fn();
  const repairPending = jest.fn();
  const reconcilePending = jest.fn();
  const drainBulkImports = jest.fn();

  beforeEach(async () => {
    jest.clearAllMocks();
    drain.mockResolvedValue({ processed: 2, failed: 0, remaining: 0 });
    repairPending.mockResolvedValue({ repaired: 1, failed: 0, remaining: 0 });
    reconcilePending.mockResolvedValue({
      reconciled: 1,
      failed: 0,
      remaining: 0,
    });
    drainBulkImports.mockResolvedValue({
      jobs: 1,
      rows: 4,
      remaining: 0,
      reconciliation: 2,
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
        {
          provide: BulkImportProcessorService,
          useValue: { drain: drainBulkImports },
        },
      ],
    }).compile();

    controller = module.get<JobQueueController>(JobQueueController);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates and exposes the bounded bulk-import monitoring receipt', async () => {
    const result = await controller.drain();
    expect(drain).toHaveBeenCalledTimes(1);
    expect(reconcilePending).toHaveBeenCalledWith(50);
    expect(repairPending).toHaveBeenCalledWith(50);
    expect(drainBulkImports).toHaveBeenCalledWith(20, 45_000);
    expect(reconcilePending.mock.invocationCallOrder[0]).toBeLessThan(
      repairPending.mock.invocationCallOrder[0],
    );
    expect(result).toEqual({
      processed: 2,
      failed: 0,
      remaining: 0,
      bulkImports: {
        jobs: 1,
        rows: 4,
        remaining: 0,
        reconciliation: 2,
      },
    });
  });
});
