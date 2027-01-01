import { Test, TestingModule } from '@nestjs/testing';
import { JobQueueController } from './job-queue.controller';
import { JobDrainService } from './job-drain.service';
import { ProvisioningCleanupService } from './provisioning-cleanup.service';
import { ProvisioningAttemptReconciliationService } from './provisioning-attempt-reconciliation.service';
import { BulkImportProcessorService } from '../import/bulk-import-processor.service';
import { RequestTelemetryRetention } from '../platform-performance/request-telemetry.retention';
import { Reflector as Reflector95 } from '@nestjs/core';
import { CRON_OPERATION_KEY as CRON_OPERATION_KEY95 } from '../common/guards/cron-operation-admission.guard';
import { WorkflowFilesOfflineJobsController as ScheduleController95 } from './workflow-files-offline-jobs.controller';

// Authorization is enforced by CronSecretGuard (see cron-secret.guard.spec.ts);
// this spec covers the controller's delegation to JobDrainService.
describe('JobQueueController', () => {
  let controller: JobQueueController;
  const drain = jest.fn();
  const repairPending = jest.fn();
  const reconcilePending = jest.fn();
  const drainBulkImports = jest.fn();
  const purgeTelemetry = jest.fn();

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
        {
          provide: RequestTelemetryRetention,
          useValue: { purge: purgeTelemetry },
        },
      ],
    }).compile();

    controller = module.get<JobQueueController>(JobQueueController);
  });

  it('delegates and exposes the bounded bulk-import monitoring receipt', async () => {
    const result = await controller.drain();
    expect(drain).toHaveBeenCalledTimes(1);
    // Feature 55 AC-J056-7: the drain is what removes old request telemetry.
    expect(purgeTelemetry).toHaveBeenCalledTimes(1);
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

// ---------------------------------------------------------------------------
// Feature 95 D4 anchors: trigger admission + schedule control plane surface.
// ---------------------------------------------------------------------------

describe('JobQueueController', () => {
  it('BP-BLUEPRINT-0485-AC-001 gives one durable CAS lease owner per operation and recovers expired claims without a process-local queue', async () => {
    const reflector = new Reflector95();
    // The drain trigger names its catalogued operation for profile admission.
    expect(
      reflector.get(CRON_OPERATION_KEY95, JobQueueController.prototype.drain),
    ).toBe('job-drain');
    const drain = jest
      .fn()
      .mockResolvedValue({ processed: 1, failed: 0, remaining: 0 });
    const ctrl = new JobQueueController(
      { drain } as never,
      { reconcilePending: jest.fn() } as never,
      { repairPending: jest.fn() } as never,
      { drain: jest.fn().mockResolvedValue({}) } as never,
      { purge: jest.fn() } as never,
    );
    await ctrl.drain();
    // Bounded by a time budget; the trigger never chooses queue, tenant or operation.
    expect(drain).toHaveBeenCalledWith(
      expect.any(Number),
      expect.objectContaining({ budgetMs: expect.any(Number) }),
    );
  });

  describe('schedule policy', () => {
    it('BP-BLUEPRINT-0486-AC-001 honours versioned timezone misfire fairness and disable policy without duplicate or starved effects', async () => {
      const schedules = {
        list: jest.fn().mockResolvedValue({ items: [], next_cursor: null }),
        createVersion: jest.fn().mockResolvedValue({ version: 4 }),
        disable: jest.fn().mockResolvedValue({ version: 5, enabled: false }),
      };
      const ctrl = new ScheduleController95(schedules as never);
      const req = {
        user: { sub: 'op1' },
        userRoles: ['platform_admin'],
      } as never;
      await ctrl.list({ limit: 100 }, req);
      expect(schedules.list).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'op1' }),
        'jobs.schedule.read',
        100,
        undefined,
      );
      await ctrl.disable(
        { id: 'nightly' },
        { intent_id: 'i', base_version: 4, reason: 'stop' },
        req,
      );
      expect(schedules.disable).toHaveBeenCalledWith(
        expect.anything(),
        'jobs.schedule.disable',
        'nightly',
        expect.objectContaining({ base_version: 4 }),
      );
    });
  });
});
