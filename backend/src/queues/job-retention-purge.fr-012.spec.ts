import { JobRetentionPurgeService } from './job-retention-purge.service';
import type { PrismaService } from '../prisma/prisma.service';

describe('FR-012 bounded, lease-fenced retention purge', () => {
  function build(opts: { rule: unknown; held?: boolean }) {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ held: opts.held ?? true }]),
      $executeRaw: jest.fn().mockResolvedValue(7),
    };
    const prisma = {
      job_queue: {
        findMany: jest.fn().mockResolvedValue([{ queue: 'report' }]),
      },
      job_retention_policies: {
        findFirst: jest.fn().mockResolvedValue(opts.rule),
      },
      $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) =>
        fn(tx),
      ),
    };
    return {
      tx,
      svc: new JobRetentionPurgeService(prisma as unknown as PrismaService),
    };
  }

  const rule = {
    version: 1,
    completed_retention_days: 30,
    terminal_retention_days: 90,
  };

  it('FR-012 refuses to purge a queue without a versioned retention policy', async () => {
    const { tx, svc } = build({ rule: null });
    await expect(svc.purge()).resolves.toMatchObject({
      refused: ['report'],
      purged: {},
    });
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });

  it('FR-012 never deletes pending/processing or unreconciled rows and is bounded', async () => {
    const { tx, svc } = build({ rule });
    await expect(svc.purge()).resolves.toMatchObject({ purged: { report: 7 } });
    const sql = (
      tx.$executeRaw.mock.calls[0][0] as { strings: string[] }
    ).strings.join('?');
    expect(sql).toContain("status = 'completed'");
    expect(sql).toContain("status IN ('failed', 'blocked', 'cancelled')");
    expect(sql).not.toContain("'pending'");
    expect(sql).not.toContain("'processing'");
    expect(sql).toContain("effect_state IN ('none', 'reconciled')");
    expect(sql).toContain('LIMIT');
  });

  it('FR-012 a concurrent purge without the fence does nothing', async () => {
    const { tx, svc } = build({ rule, held: false });
    await expect(svc.purge()).resolves.toMatchObject({
      fenced: true,
      purged: {},
    });
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });
});
