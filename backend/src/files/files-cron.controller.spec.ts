import { Logger } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Test, TestingModule } from '@nestjs/testing';
import { FilesCronController } from './files-cron.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { STORAGE_BUCKET } from './files-storage.service';
import { purgeExpiredFileObjects } from './files-storage-gc.helper';
import { FilesScanService } from './files-scan.service';

jest.mock('./files-storage-gc.helper', () => ({
  purgeExpiredFileObjects: jest.fn(),
}));

const purge = purgeExpiredFileObjects as jest.Mock;

/**
 * PII / DATA-LOSS wiring suite for the file-purge cron endpoint.
 *
 * The reaper's own destruction logic lives in files-storage-gc.helper.spec.ts;
 * what is asserted here is the part that cannot be seen from inside the helper:
 *  - it is pointed at the REAL uploads bucket with the REAL storage client (a
 *    wrong bucket or a stub client means deleted student photos / medical scans
 *    are never destroyed while the endpoint keeps answering 200 ok),
 *  - the per-run counters reach the caller verbatim, so a bucket outage shows up
 *    in the cron log as `failed > 0` instead of a bare "ok",
 *  - a reaper failure is NOT swallowed into `{ ok: true }` — Vercel Cron must be
 *    able to see the run fail and retry it.
 */
describe('FilesCronController', () => {
  let controller: FilesCronController;
  const scanService = { sweep: jest.fn(), reconcileFile: jest.fn() };
  let getClient: jest.Mock;
  let prisma: PrismaService;
  const storageClient = { storage: { from: jest.fn() } };

  beforeEach(async () => {
    jest.clearAllMocks();
    purge.mockResolvedValue({ scanned: 0, purged: 0, failed: 0 });
    getClient = jest.fn().mockReturnValue(storageClient);
    prisma = { file_records: { findMany: jest.fn() } } as unknown as PrismaService; // prettier-ignore

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FilesCronController],
      providers: [
        { provide: PrismaService, useValue: prisma },
        { provide: SupabaseService, useValue: { getClient } },
        { provide: FilesScanService, useValue: scanService },
      ],
    }).compile();

    controller = module.get(FilesCronController);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('reports the reaper counters verbatim alongside ok', async () => {
    purge.mockResolvedValue({ scanned: 42, purged: 40, failed: 2 });

    const result = await controller.run();

    // `failed: 2` must survive to the response: those two files' PII bytes are
    // still retrievable from the bucket and need operator follow-up.
    expect(result).toEqual({ ok: true, scanned: 42, purged: 40, failed: 2 });
    expect(purge).toHaveBeenCalledTimes(1);
  });

  it('runs the reaper against the real uploads bucket and the live storage client', async () => {
    await controller.run();

    const args = purge.mock.calls[0][0];
    expect(args.bucket).toBe(STORAGE_BUCKET);
    expect(args.client).toBe(storageClient);
    expect(args.prisma).toBe(prisma);
    expect(args.logger).toBeInstanceOf(Logger);
    // The client is fetched from SupabaseService per run, not captured at boot.
    expect(getClient).toHaveBeenCalledTimes(1);
  });

  it('does not report ok when the purge fails — the cron run must surface as failed', async () => {
    purge.mockRejectedValueOnce(new Error('storage unreachable'));

    await expect(controller.run()).rejects.toThrow('storage unreachable');
  });

  it('still answers ok on an empty sweep (nothing due is not an error)', async () => {
    const result = await controller.run();

    expect(result).toEqual({ ok: true, scanned: 0, purged: 0, failed: 0 });
  });

  it('GET internal/cron/file-scan runs the bounded inspection sweep and reports its totals', async () => {
    scanService.sweep.mockResolvedValueOnce({
      scanned: 3,
      usable: 1,
      rejected: 1,
      inconclusive: 1,
    });
    await expect(controller.scan()).resolves.toEqual({
      ok: true,
      scanned: 3,
      usable: 1,
      rejected: 1,
      inconclusive: 1,
    });
    expect(scanService.sweep).toHaveBeenCalledWith();
  });

  it('the inspection sweep is scheduled by Vercel Cron alongside the purge (INV-STORAGE-004)', () => {
    // A sweep endpoint nobody schedules would leave abandoned quarantined
    // rows to progress only on an authorized read.
    const vercel = JSON.parse(
      readFileSync(join(__dirname, '../../vercel.json'), 'utf8'),
    ) as { crons: Array<{ path: string; schedule: string }> };
    const paths = vercel.crons.map((c) => c.path);
    expect(paths).toContain('/api/v1/internal/cron/file-purge');
    expect(paths).toContain('/api/v1/internal/cron/file-scan');
    const scan = vercel.crons.find(
      (c) => c.path === '/api/v1/internal/cron/file-scan',
    );
    expect(scan?.schedule).toMatch(/^\*\/\d+ \* \* \* \*$/);
    // The route the schedule names is the route the controller declares.
    const route = Reflect.getMetadata(
      'path',
      FilesCronController.prototype.scan,
    ) as string;
    expect(`/api/v1/internal/cron/${route}`).toBe(scan?.path);
  });
});
