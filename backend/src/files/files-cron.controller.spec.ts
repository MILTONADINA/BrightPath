import { Test, TestingModule } from '@nestjs/testing';
import { FilesCronController } from './files-cron.controller';
import { purgeExpiredFileObjects } from './files-storage-gc.helper';
import { FilesCleanupService } from './usage/files-cleanup.service';
import {
  FILES_USE_OPERATION_KEY,
  FilesUseProfileGuard,
} from './usage/files-use-profile.guard';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { CronOperationAdmissionGuard } from '../common/guards/cron-operation-admission.guard';

jest.mock('./files-storage-gc.helper', () => ({
  purgeExpiredFileObjects: jest.fn(),
}));

const purge = purgeExpiredFileObjects as jest.Mock;

/**
 * PII / DATA-LOSS wiring suite for the file-purge cron endpoint.
 *
 * Feature 15 current-state delta (2): GET /internal/cron/file-purge is now a
 * thin alias of the FR-008 cleanup contract (no parallel second file API). The
 * cleanup's own destruction logic lives in usage/fr-008-file-cleanup.spec.ts;
 * what is asserted here is the wiring that cannot be seen from inside it:
 *  - the cron runs the ONE shared FilesCleanupService and never the retired
 *    `file_records` reaper (a second reaper would be a parallel file API),
 *  - the per-run result reaches the caller verbatim, so a claim/removal
 *    failure shows up in the cron log instead of a bare "ok",
 *  - a cleanup failure is NOT swallowed — Vercel Cron must be able to see the
 *    run fail and retry it,
 *  - the route is gated by the files-use profile, the cron secret and the
 *    cron-operation admission, in that order.
 */
describe('FilesCronController', () => {
  let controller: FilesCronController;
  const runOnce = jest.fn();

  const result = (over: Record<string, unknown> = {}) => ({
    reconciled: 0,
    outcome: 'NOTHING_DUE',
    object_id: null,
    recovered_stale_claims: 0,
    ...over,
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    runOnce.mockResolvedValue(result());

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FilesCronController],
      providers: [{ provide: FilesCleanupService, useValue: { runOnce } }],
    })
      .overrideGuard(FilesUseProfileGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CronSecretGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CronOperationAdmissionGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(FilesCronController);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('reports the cleanup result verbatim', async () => {
    const purged = result({
      reconciled: 1,
      outcome: 'PURGED',
      object_id: 'obj-1',
      recovered_stale_claims: 2,
    });
    runOnce.mockResolvedValue(purged);

    await expect(controller.run()).resolves.toEqual(purged);
    expect(runOnce).toHaveBeenCalledTimes(1);
  });

  it('runs the shared cleanup contract, never the retired file_records reaper', async () => {
    await controller.run();

    expect(runOnce).toHaveBeenCalledTimes(1);
    expect(runOnce).toHaveBeenCalledWith();
    expect(purge).not.toHaveBeenCalled();
  });

  it('does not report success when the cleanup fails — the cron run must surface as failed', async () => {
    runOnce.mockRejectedValueOnce(new Error('storage unreachable'));

    await expect(controller.run()).rejects.toThrow('storage unreachable');
  });

  it('answers the empty-sweep result (nothing due is not an error)', async () => {
    await expect(controller.run()).resolves.toEqual(result());
  });

  it('is gated by the files-use profile, cron secret and cron admission, as the cleanup operation', () => {
    expect(Reflect.getMetadata('__guards__', FilesCronController)).toEqual([
      FilesUseProfileGuard,
      CronSecretGuard,
      CronOperationAdmissionGuard,
    ]);
    expect(
      Reflect.getMetadata(
        FILES_USE_OPERATION_KEY,
        FilesCronController.prototype.run,
      ),
    ).toBe('cleanup');
  });
});
