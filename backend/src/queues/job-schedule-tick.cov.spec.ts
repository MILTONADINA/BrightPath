jest.mock('./job-outbox.helper', () => ({
  enqueueInTransaction: jest.fn(async () => ({ id: 'job1' })),
}));
jest.mock('./job-schedule-tick.helper', () => ({
  GLOBAL_SCOPE_KEY: 'global',
  planFires: jest.fn(),
  dedupeKeyFor: jest.fn(() => 'dedupe-1'),
}));

import { Prisma } from '@prisma/client';
import { enqueueInTransaction } from './job-outbox.helper';
import { planFires } from './job-schedule-tick.helper';
import { JobScheduleTickService } from './job-schedule-tick.service';

const NOW = new Date('2026-11-18T06:00:00Z');
const version = (over: Record<string, unknown> = {}) => ({
  id: 'p1',
  policy_key: 'k',
  version: 2,
  target_queue: 'report',
  target_job_name: 'daily',
  effective_at: new Date('2026-01-01T00:00:00Z'),
  ...over,
});
const fire = (verdict: unknown, v = version()) => ({
  version: v,
  verdict,
  fire: { nominal_at: NOW, local_key: 'lk' },
});

function build(
  opts: {
    versions?: unknown[];
    last?: unknown;
    running?: number;
    txError?: unknown;
  } = {},
) {
  const tx = {
    job_schedule_runs: {
      create: jest.fn(async () => ({ id: 'run1' })),
      update: jest.fn(),
    },
  };
  const prisma = {
    $executeRaw: jest.fn(),
    job_schedule_policies: {
      findMany: jest.fn(async (args: { distinct?: unknown }) =>
        args.distinct ? [{ policy_key: 'k' }] : (opts.versions ?? [version()]),
      ),
    },
    job_schedule_runs: {
      findFirst: jest.fn(async () => opts.last ?? null),
      count: jest.fn(async () => opts.running ?? 0),
    },
    $transaction: jest.fn(async (fn: (t: unknown) => unknown) => {
      if (opts.txError) throw opts.txError;
      return fn(tx);
    }),
  };
  return { svc: new JobScheduleTickService(prisma as never), prisma, tx };
}

beforeEach(() => jest.clearAllMocks());

describe('JobScheduleTickService.tick', () => {
  it('plans from the earliest effective version when nothing ran, enqueueing one durable job per fire', async () => {
    (planFires as jest.Mock).mockReturnValue([fire({ action: 'run' })]);
    const { svc, tx } = build({
      versions: [
        version({ effective_at: new Date('2026-03-01T00:00:00Z') }),
        version({ effective_at: new Date('2026-01-01T00:00:00Z') }),
      ],
    });
    expect(await svc.tick(NOW)).toEqual({
      policies: 1,
      runs: 1,
      skipped: 0,
      duplicates: 0,
    });
    expect(planFires).toHaveBeenCalledWith(
      expect.objectContaining({
        from: new Date('2026-01-01T00:00:00Z'),
        to: NOW,
        runInFlight: false,
        maxFires: 200,
      }),
    );
    expect(enqueueInTransaction).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        queue: 'report',
        name: 'daily',
        tenantId: null,
        dedupeKey: 'dedupe-1',
        scheduleRunId: 'run1',
      }),
    );
    expect(tx.job_schedule_runs.update).toHaveBeenCalledWith({
      where: { id: 'run1' },
      data: { job_id: 'job1' },
    });
  });

  it('resumes one millisecond after the last logical fire and notes an overlapping in-flight run', async () => {
    (planFires as jest.Mock).mockReturnValue([]);
    const last = new Date('2026-11-17T06:00:00Z');
    const { svc, prisma } = build({
      last: { logical_fire_at: last },
      running: 1,
    });
    await svc.tick(NOW);
    expect(planFires).toHaveBeenCalledWith(
      expect.objectContaining({
        from: new Date(last.getTime() + 1),
        runInFlight: true,
      }),
    );
    expect(prisma.job_schedule_runs.count).toHaveBeenCalledWith({
      where: { policy_key: 'k', status: 'running' },
    });
  });

  it('plans nothing for a policy with no effective version', async () => {
    const { svc } = build({ versions: [] });
    expect(await svc.tick(NOW)).toEqual({
      policies: 1,
      runs: 0,
      skipped: 0,
      duplicates: 0,
    });
    expect(planFires).not.toHaveBeenCalled();
  });

  it('records a skipped fire with its reason and enqueues nothing', async () => {
    (planFires as jest.Mock).mockReturnValue([
      fire({ action: 'skip', reason: 'overlap' }),
    ]);
    const { svc, tx } = build();
    expect(await svc.tick(NOW)).toMatchObject({ runs: 0, skipped: 1 });
    expect(tx.job_schedule_runs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'skipped',
          skip_reason: 'overlap',
          started_at: null,
        }),
      }),
    );
    expect(enqueueInTransaction).not.toHaveBeenCalled();
  });

  it('a version with no target job records the run but enqueues nothing', async () => {
    (planFires as jest.Mock).mockReturnValue([
      fire({ action: 'run' }, version({ target_job_name: null })),
    ]);
    const { svc } = build();
    expect(await svc.tick(NOW)).toMatchObject({ runs: 1 });
    expect(enqueueInTransaction).not.toHaveBeenCalled();
  });

  it('absorbs a duplicate logical fire key and rethrows any other failure', async () => {
    (planFires as jest.Mock).mockReturnValue([fire({ action: 'run' })]);
    const dup = new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'x',
    });
    expect(await build({ txError: dup }).svc.tick(NOW)).toMatchObject({
      runs: 0,
      duplicates: 1,
    });
    const boom = new Error('db down');
    await expect(build({ txError: boom }).svc.tick(NOW)).rejects.toBe(boom);
  });
});
