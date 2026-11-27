import { JobReaperService } from './job-reaper.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { SentryService } from '../common/monitoring/sentry.service';

describe('FR-003 bounded lease reclaim', () => {
  const sentry = { captureException: jest.fn() } as unknown as SentryService;

  function reaper(rows: unknown[]) {
    const prisma = { $queryRaw: jest.fn().mockResolvedValue(rows) };
    return {
      prisma,
      svc: new JobReaperService(prisma as unknown as PrismaService, sentry),
    };
  }

  beforeEach(() => jest.clearAllMocks());

  it('FR-003 reclaims by lease expiry, counts the attempt and preserves the effect id', async () => {
    const { prisma, svc } = reaper([]);
    await svc.reclaimOrphaned();
    const sql = (
      prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
    ).strings.join('?');
    expect(sql).toContain('lease_expires_at < now()');
    expect(sql).toContain('attempts = j.attempts + 1');
    expect(sql).toContain(
      'effect_id = COALESCE(j.effect_id, gen_random_uuid())',
    );
    expect(sql).toContain('FOR UPDATE SKIP LOCKED');
    expect(sql).toContain('LIMIT');
  });

  it('FR-003 never re-runs a dispatching job; it becomes indeterminate and alerts', async () => {
    const { prisma, svc } = reaper([
      {
        id: 'j1',
        queue: 'email',
        name: 'send',
        payload: {},
        attempts: 1,
        tenant_id: 't1',
        last_error: 'JOB.LEASE.EXPIRED',
        status: 'dispatching',
        effect_state: 'indeterminate',
      },
    ]);
    await svc.reclaimOrphaned();
    const sql = (
      prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
    ).strings.join('?');
    expect(sql).toContain("WHEN j.status = 'dispatching' THEN 'dispatching'");
    expect(sentry.captureException).toHaveBeenCalledTimes(1);
  });

  it('FR-003 fails an exhausted job and raises the per-job alert', async () => {
    const { svc } = reaper([
      {
        id: 'j2',
        queue: 'report',
        name: 'r',
        payload: {},
        attempts: 3,
        tenant_id: 't1',
        last_error: 'JOB.LEASE.EXPIRED',
        status: 'failed',
        effect_state: null,
      },
      {
        id: 'j3',
        queue: 'report',
        name: 'r',
        payload: {},
        attempts: 1,
        tenant_id: 't1',
        last_error: 'JOB.LEASE.EXPIRED',
        status: 'pending',
        effect_state: null,
      },
    ]);
    await expect(svc.reclaimOrphaned()).resolves.toBe(2);
    expect(sentry.captureException).toHaveBeenCalledTimes(1);
  });
});
