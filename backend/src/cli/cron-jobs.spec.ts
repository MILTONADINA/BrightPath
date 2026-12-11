import { readFileSync } from 'fs';
import { join } from 'path';
import type { INestApplicationContext } from '@nestjs/common';
import { JobQueueController } from '../queues/job-queue.controller';
import { PaymentCleanupCronController } from '../finance/payment-cleanup-cron.controller';
import { SubscriptionCronController } from '../subscriptions/subscription-cron.controller';
import { AuditIntegrityCronController } from '../audit/audit-integrity-cron.controller';
import { EventsCronController } from '../events/events-cron.controller';
import { CRON_JOBS, findCronJob } from './cron-jobs';

/**
 * Registry checks for the host-cron CLI. The drift test is the important one:
 * every scheduled path in backend/cron-schedule.json must have a runnable job, and
 * every job must mirror a Vercel path, so a new schedule can't ship without a
 * host-cron equivalent (and vice versa).
 */

type Handler = (...args: unknown[]) => Promise<unknown>;

/** Context that resolves each controller token to its own stub instance. */
function fakeContext(stubs: Map<unknown, Record<string, Handler>>) {
  const get = jest.fn((token: unknown) => {
    const instance = stubs.get(token);
    if (instance === undefined) throw new Error('no provider');
    return instance;
  });
  return { get } as unknown as INestApplicationContext & { get: jest.Mock };
}

describe('cron job registry — drift against cron-schedule.json', () => {
  it('has exactly one host-cron job per Vercel cron path', () => {
    const vercel = JSON.parse(
      readFileSync(join(__dirname, '..', '..', 'cron-schedule.json'), 'utf8'),
    ) as { crons: Array<{ path: string }> };
    const vercelPaths = vercel.crons.map((cron) => cron.path).sort();
    const jobPaths = CRON_JOBS.map((job) => job.vercelPath).sort();
    expect(jobPaths).toEqual(vercelPaths);
  });

  it('gives every job a unique CLI name', () => {
    const names = CRON_JOBS.map((job) => job.name);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('cron job registry — each job maps to its handler', () => {
  const cases: Array<{ name: string; controller: unknown; method: string }> = [
    { name: 'drain', controller: JobQueueController, method: 'drain' },
    {
      name: 'payment-cleanup',
      controller: PaymentCleanupCronController,
      method: 'run',
    },
    {
      name: 'subscription-lifecycle',
      controller: SubscriptionCronController,
      method: 'run',
    },
    {
      name: 'audit-integrity',
      controller: AuditIntegrityCronController,
      method: 'run',
    },
    {
      name: 'event-feed-retention',
      controller: EventsCronController,
      method: 'run',
    },
  ];

  it.each(cases)(
    '$name invokes $controller.$method on its own controller',
    async ({ name, controller, method }) => {
      const handler = jest.fn().mockResolvedValue({ ok: true });
      const stub = { [method]: handler };
      const context = fakeContext(new Map([[controller, stub]]));

      const job = findCronJob(name);
      expect(job).toBeDefined();
      await job?.run(context);

      expect(context.get).toHaveBeenCalledWith(controller);
      expect(handler).toHaveBeenCalledTimes(1);
    },
  );

  it('returns undefined for an unknown job name', () => {
    expect(findCronJob('nope')).toBeUndefined();
    // feature-15 FR-010: the file-purge schedule is retired with its Vercel cron.
    expect(findCronJob('file-purge')).toBeUndefined();
    expect(findCronJob('DRAIN')).toBeUndefined();
    expect(findCronJob('')).toBeUndefined();
  });
});
