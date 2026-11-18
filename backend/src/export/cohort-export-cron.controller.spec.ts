import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { CohortExportCronController } from './cohort-export-cron.controller';
import {
  UNDECIDED_COHORT_EXPORT_POLICY,
  UnavailableCohortExportArtifactStore,
  UnavailableCohortExportIssuer,
} from './cohort-export-ports';

/**
 * US-52.2 / FR-006: the internal trigger that drives export generation. Written for the
 * row; not run in this generation pass (owner order 2026-11-10).
 */
describe('CohortExportCronController (US-52.2 FR-006 trigger)', () => {
  const T = '11111111-1111-4111-8111-111111111111';
  const ORG = '22222222-2222-4222-8222-222222222222';

  function build(jobs: unknown[], runOnce = jest.fn()) {
    const tx = {
      export_jobs: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      export_jobs: {
        findMany: jest.fn().mockResolvedValue(jobs),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
    };
    const controller = new CohortExportCronController(
      prisma as never,
      { runOnce } as never,
      UNDECIDED_COHORT_EXPORT_POLICY,
      [],
      new UnavailableCohortExportArtifactStore(),
      {},
      new UnavailableCohortExportIssuer(),
    );
    return { controller, prisma, runOnce, tx };
  }

  it('is guarded by CronSecretGuard under internal/cron', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      CohortExportCronController,
    ) as unknown[];
    expect(guards).toContain(CronSecretGuard);
    expect(Reflect.getMetadata(PATH_METADATA, CohortExportCronController)).toBe(
      'internal/cron',
    );
    expect(
      Reflect.getMetadata(
        PATH_METADATA,
        CohortExportCronController.prototype.run,
      ),
    ).toBe('cohort-export-generate');
  });

  it('drains an empty queue and reports zero work', async () => {
    const { controller } = build([]);
    await expect(controller.run()).resolves.toMatchObject({
      ok: true,
      scanned: 0,
      ready: 0,
    });
  });

  it('hands a REQUESTED job to runOnce with the tenant from the job row', async () => {
    const runOnce = jest.fn().mockResolvedValue('FAILED');
    const { controller } = build(
      [
        {
          id: 'job-1',
          tenant_id: T,
          organization_id: ORG,
          requester_id: 'u',
          purpose: 'ADMINISTRATIVE_REPORT',
          state: 'REQUESTED',
          official_document: false,
          state_changed_at: new Date(),
        },
      ],
      runOnce,
    );
    const out = await controller.run();
    expect(runOnce).toHaveBeenCalledWith(T, 'job-1');
    // Default bindings admit no purpose: the job ends FAILED, never READY.
    expect(out).toMatchObject({ scanned: 1, failed: 1, ready: 0 });
  });

  it('fails a stale GENERATING job of an undecided purpose without running it', async () => {
    const runOnce = jest.fn();
    const { controller, tx } = build(
      [
        {
          id: 'job-2',
          tenant_id: T,
          organization_id: ORG,
          requester_id: 'u',
          purpose: 'ADMINISTRATIVE_REPORT',
          state: 'GENERATING',
          official_document: false,
          state_changed_at: new Date(0),
        },
      ],
      runOnce,
    );
    const out = await controller.run();
    expect(runOnce).not.toHaveBeenCalled();
    expect(out.timed_out).toBe(1);
    expect(tx.export_jobs.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: T, organization_id: ORG }),
        data: expect.objectContaining({
          state: 'FAILED',
          failure_reason: 'PURPOSE_DISABLED',
        }),
      }),
    );
  });
});
