/** F03 R14: assertion-driven coverage of the installed scheduler CLI path. */
import { Test } from '@nestjs/testing';
import { PaymentCleanupCronController } from '../finance/payment-cleanup-cron.controller';
import { ScheduledControlPlaneService } from '../release-authority/scheduled-control-plane.service';
import { CRON_JOBS } from './cron-jobs';
import { runCronCli } from './run-cron';

jest.mock('dotenv/config', () => ({}));
jest.mock('../app.module', () => ({ AppModule: class MockAppModule {} }));

it.each([
  ['SUCCEEDED', true, 0],
  ['SCHEMA_PENDING', false, 1],
] as const)(
  'installed CLI preserves %s, invokes work once and closes its context',
  async (outcome, ok, exitCode) => {
    const counters = { deleted: 0 };
    const work = jest.fn(async () => counters);
    const result = { outcome, ok, counters };
    const scheduled = jest.fn(
      async (_job: unknown, execute: () => Promise<unknown>) => {
        expect(await execute()).toBe(counters);
        return result;
      },
    );
    const context = await Test.createTestingModule({
      providers: [
        { provide: PaymentCleanupCronController, useValue: { run: work } },
        { provide: ScheduledControlPlaneService, useValue: { run: scheduled } },
      ],
    }).compile();
    const close = jest.spyOn(context, 'close');
    const out = jest.fn();
    const err = jest.fn();
    const job = CRON_JOBS.find((entry) => entry.name === 'payment-cleanup');
    expect(job).toBeDefined();
    expect(
      await runCronCli(['payment-cleanup'], {
        createContext: async () => context,
        environment: { NODE_ENV: 'production' },
        out,
        err,
      }),
    ).toBe(exitCode);
    expect(scheduled).toHaveBeenCalledTimes(1);
    expect(scheduled).toHaveBeenCalledWith(
      job?.admission,
      expect.any(Function),
    );
    expect(work).toHaveBeenCalledTimes(1);
    expect(out).toHaveBeenCalledWith(JSON.stringify(result));
    expect(err).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledTimes(1);
  },
);

it('refuses to construct a CLI registry without its exact scheduler contract', () => {
  jest.isolateModules(() => {
    jest.doMock(
      '../release-authority/scheduled-control-plane.catalogue',
      () => ({
        SCHEDULED_CONTROL_PLANE_JOBS: [],
      }),
    );
    try {
      expect(() => require('./cron-jobs')).toThrow(
        'SCHEDULER_CONTRACT_MISSING:drain',
      );
    } finally {
      jest.dontMock('../release-authority/scheduled-control-plane.catalogue');
    }
  });
});
