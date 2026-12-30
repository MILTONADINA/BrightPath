import { Logger } from '@nestjs/common';
import {
  loadDrainPolicy,
  reportStarvation,
  DRAIN_POLICY_KEY,
} from './job-drain-fairness.helper';

describe('job drain fairness', () => {
  it('loads the newest effective job-drain policy or null', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        version: 2,
        enabled: true,
        max_work: 4,
        tenant_share_percent: null,
        starvation_bound_seconds: 30,
      });
    const prisma = { job_schedule_policies: { findFirst } } as never;
    expect(await loadDrainPolicy(prisma)).toBeNull();
    expect(await loadDrainPolicy(prisma)).toMatchObject({
      version: 2,
      max_work: 4,
    });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          policy_key: DRAIN_POLICY_KEY,
          effective_at: { lte: expect.any(Date) },
        },
        orderBy: { version: 'desc' },
      }),
    );
  });

  it('alerts only when the oldest due job exceeds the bound', async () => {
    const logger = { error: jest.fn() } as unknown as Logger;
    const sentry = { captureException: jest.fn() };
    const policy = {
      version: 1,
      enabled: true,
      max_work: 1,
      tenant_share_percent: null,
      starvation_bound_seconds: null as number | null,
    };
    const findFirst = jest.fn();
    const prisma = { job_queue: { findFirst } } as never;
    expect(
      await reportStarvation(prisma, logger, sentry as never, policy),
    ).toBe(false);
    expect(findFirst).not.toHaveBeenCalled();

    policy.starvation_bound_seconds = 60;
    findFirst.mockResolvedValueOnce(null);
    expect(
      await reportStarvation(prisma, logger, sentry as never, policy),
    ).toBe(false);

    findFirst.mockResolvedValueOnce({
      id: 'job-1',
      queue: 'import',
      run_after: new Date(Date.now() - 10_000),
    });
    expect(
      await reportStarvation(prisma, logger, sentry as never, policy),
    ).toBe(false);

    const runAfter = new Date(Date.now() - 120_000);
    findFirst.mockResolvedValueOnce({
      id: 'job-2',
      queue: 'import',
      run_after: runAfter,
    });
    expect(
      await reportStarvation(prisma, logger, sentry as never, policy),
    ).toBe(true);
    expect(logger.error).toHaveBeenCalled();
    expect(sentry.captureException).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({
        jobId: 'job-2',
        queue: 'import',
        policyVersion: 1,
      }),
    );
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'pending', run_after: { lte: expect.any(Date) } },
      }),
    );
  });
});
