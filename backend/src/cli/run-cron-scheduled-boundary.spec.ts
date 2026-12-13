/** INV-AUTHZ-156: restricted CLI outcomes come from the shared scheduled runner. */
import { Test } from '@nestjs/testing';
import { JobQueueController } from '../queues/job-queue.controller';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ScheduledControlPlaneService } from '../release-authority/scheduled-control-plane.service';
import type { ScheduledControlPlaneJob } from '../release-authority/scheduled-control-plane.catalogue';
import { CRON_JOBS } from './cron-jobs';
import { runCronCli } from './run-cron';

jest.mock('../app.module', () => ({ AppModule: class MockAppModule {} }));
jest.mock('../common/monitoring/sentry.service', () => ({
  SentryService: jest.fn(),
}));

it.each([true, false])(
  'restricted CLI dispatches through the runner and maps ok=%s to its exit status',
  async (ok) => {
    const work = jest.fn(async () => ({ processed: 1 }));
    const run = jest.fn(
      async (
        admission: ScheduledControlPlaneJob,
        perform: () => Promise<unknown>,
      ) => {
        expect(admission).toEqual(CRON_JOBS[0].admission);
        expect(work).not.toHaveBeenCalled();
        const counters = await perform();
        expect(counters).toEqual({ processed: 1 });
        return { ok, counters };
      },
    );
    const module = await Test.createTestingModule({
      providers: [
        { provide: JobQueueController, useValue: { drain: work } },
        { provide: ScheduledControlPlaneService, useValue: { run } },
      ],
    }).compile();
    const out: string[] = [];
    const err: string[] = [];
    const close = jest.spyOn(module, 'close');
    const code = await runCronCli(['drain'], {
      createContext: async () => module,
      environment: { NODE_ENV: 'production' },
      out: (line) => out.push(line),
      err: (line) => err.push(line),
    });
    expect(code).toBe(ok ? 0 : 1);
    expect(run).toHaveBeenCalledTimes(1);
    expect(work).toHaveBeenCalledTimes(1);
    expect(out).toEqual([JSON.stringify({ ok, counters: { processed: 1 } })]);
    expect(err).toEqual([]);
    expect(close).toHaveBeenCalledTimes(1);
  },
);

it('an emergency-disable refusal exits 1 without invoking the domain callback', async () => {
  const work = jest.fn(async () => ({ processed: 1 }));
  const run = jest.fn(() => {
    throw new DomainException(
      ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE,
      'This operation is temporarily disabled.',
    );
  });
  const module = await Test.createTestingModule({
    providers: [
      { provide: JobQueueController, useValue: { drain: work } },
      { provide: ScheduledControlPlaneService, useValue: { run } },
    ],
  }).compile();
  const out: string[] = [];
  const err: string[] = [];
  const close = jest.spyOn(module, 'close');
  expect(
    await runCronCli(['drain'], {
      createContext: async () => module,
      environment: { NODE_ENV: 'production' },
      out: (line) => out.push(line),
      err: (line) => err.push(line),
    }),
  ).toBe(1);
  expect(run).toHaveBeenCalledTimes(1);
  expect(work).not.toHaveBeenCalled();
  expect(out).toEqual([]);
  expect(err).toEqual([
    'cron job drain failed: This operation is temporarily disabled.',
  ]);
  expect(close).toHaveBeenCalledTimes(1);
});
