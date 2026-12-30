import type { INestApplicationContext } from '@nestjs/common';
import { runCronCli } from './run-cron';
import { CRON_JOBS } from './cron-jobs';
import { scheduledOperationDisabled } from '../release-authority/scheduled-control-plane-admission.helper';
import { ScheduledControlPlaneService } from '../release-authority/scheduled-control-plane.service';

// Keep the CLI spec off the full Nest module graph; dispatch is what's under test.
jest.mock('../app.module', () => ({ AppModule: class MockAppModule {} }));
jest.mock('../common/monitoring/sentry.service', () => ({
  SentryService: jest.fn().mockImplementation(() => ({
    init: jest.fn().mockResolvedValue(undefined),
  })),
}));

function makeDeps(context: INestApplicationContext) {
  const out: string[] = [];
  const err: string[] = [];
  const createContext = jest.fn().mockResolvedValue(context);
  const close = jest.fn().mockResolvedValue(undefined);
  return {
    deps: {
      createContext,
      out: (line: string) => out.push(line),
      err: (line: string) => err.push(line),
    },
    out,
    err,
    createContext,
    close,
  };
}

function contextWith(
  get: (token: unknown) => unknown,
  close: jest.Mock,
): INestApplicationContext {
  return { get, close } as unknown as INestApplicationContext;
}

describe('runCronCli — usage errors exit non-zero before bootstrapping', () => {
  it('rejects an unknown job with exit 2 and never creates the Nest context', async () => {
    const close = jest.fn();
    const harness = makeDeps(contextWith(jest.fn(), close));

    const code = await runCronCli(['not-a-job'], harness.deps);

    expect(code).toBe(2);
    expect(harness.createContext).not.toHaveBeenCalled();
    expect(harness.err[0]).toContain('known jobs: drain, payment-cleanup');
    expect(harness.out).toEqual([]);
  });

  it('rejects a missing job name with exit 2', async () => {
    const harness = makeDeps(contextWith(jest.fn(), jest.fn()));
    expect(await runCronCli([], harness.deps)).toBe(2);
    expect(harness.createContext).not.toHaveBeenCalled();
  });
});

describe('runCronCli — each known job reaches its handler', () => {
  it.each(CRON_JOBS.map((job) => [job.name]))(
    'runs %s, prints its JSON result and exits 0',
    async (name) => {
      const close = jest.fn().mockResolvedValue(undefined);
      const get = jest.fn().mockImplementation(() => ({
        drain: jest.fn().mockResolvedValue({ processed: 0 }),
        run: jest.fn().mockResolvedValue({ ok: true, deleted: 0 }),
      }));
      const harness = makeDeps(contextWith(get, close));

      const code = await runCronCli([name], harness.deps);

      expect(code).toBe(0);
      expect(get).toHaveBeenCalledTimes(1);
      expect(harness.out).toHaveLength(1);
      expect(JSON.parse(harness.out[0])).toEqual(expect.any(Object));
      expect(close).toHaveBeenCalledTimes(1);
    },
  );

  it('prints { ok: true } when a handler returns nothing', async () => {
    const close = jest.fn().mockResolvedValue(undefined);
    const get = jest.fn().mockImplementation(() => ({
      run: jest.fn().mockResolvedValue(undefined),
    }));
    const harness = makeDeps(contextWith(get, close));
    expect(await runCronCli(['payment-cleanup'], harness.deps)).toBe(0);
    expect(harness.out).toEqual(['{"ok":true}']);
  });
});

describe('runCronCli — failures', () => {
  it('exits 1, reports the job name and still closes the context', async () => {
    const close = jest.fn().mockResolvedValue(undefined);
    const get = jest.fn().mockImplementation(() => ({
      run: jest.fn().mockRejectedValue(new Error('db unreachable')),
    }));
    const harness = makeDeps(contextWith(get, close));

    const code = await runCronCli(['audit-integrity'], harness.deps);

    expect(code).toBe(1);
    expect(harness.err).toEqual([
      'cron job audit-integrity failed: db unreachable',
    ]);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('reports non-Error throws as strings and still exits 1', async () => {
    const close = jest.fn().mockResolvedValue(undefined);
    const get = jest.fn().mockImplementation(() => ({
      run: jest.fn().mockRejectedValue('boom'),
    }));
    const harness = makeDeps(contextWith(get, close));
    expect(await runCronCli(['audit-integrity'], harness.deps)).toBe(1);
    expect(harness.err).toEqual(['cron job audit-integrity failed: boom']);
  });
});

describe('runCronCli — context close failures', () => {
  it('exits 0 when the job succeeded and only closing the context fails, warning named for the job', async () => {
    const close = jest.fn().mockRejectedValue(new Error('close boom'));
    const get = jest.fn().mockImplementation(() => ({
      run: jest.fn().mockResolvedValue({ processed: 0 }),
    }));
    const harness = makeDeps(contextWith(get, close));

    const code = await runCronCli(['audit-integrity'], harness.deps);

    expect(code).toBe(0);
    expect(harness.out).toEqual(['{"processed":0}']);
    expect(harness.err).toEqual([
      'warning: cron job audit-integrity context close failed: close boom',
    ]);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('logs the job failure first, exits 1 with it, and logs the close error separately', async () => {
    const close = jest.fn().mockRejectedValue(new Error('close boom'));
    const get = jest.fn().mockImplementation(() => ({
      run: jest.fn().mockRejectedValue(new Error('job boom')),
    }));
    const harness = makeDeps(contextWith(get, close));

    const code = await runCronCli(['audit-integrity'], harness.deps);

    expect(code).toBe(1);
    expect(harness.err).toEqual([
      'cron job audit-integrity failed: job boom',
      'warning: cron job audit-integrity context close failed: close boom',
    ]);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('stringifies a non-Error close failure', async () => {
    const close = jest.fn().mockRejectedValue('close-down');
    const get = jest.fn().mockImplementation(() => ({
      run: jest.fn().mockResolvedValue({ ok: true }),
    }));
    const harness = makeDeps(contextWith(get, close));
    expect(await runCronCli(['audit-integrity'], harness.deps)).toBe(0);
    expect(harness.err).toEqual([
      'warning: cron job audit-integrity context close failed: close-down',
    ]);
  });
});

describe('runCronCli — release admission (RELEASE-AUTH-AC-006)', () => {
  it.each([
    ['NODE_ENV=production', { NODE_ENV: 'production' }],
    ['VERCEL=1', { VERCEL: '1' }],
    ['VERCEL_ENV set', { VERCEL_ENV: 'preview' }],
  ])(
    'refuses an uninstalled job with exit 1 after boot resolves installed authority (%s)',
    async (_label, environment) => {
      const close = jest.fn();
      const get = jest
        .fn()
        .mockReturnValue({ run: scheduledOperationDisabled });
      const harness = makeDeps(contextWith(get, close));

      const code = await runCronCli(['drain'], {
        ...harness.deps,
        environment,
      });

      expect(code).toBe(1);
      expect(harness.createContext).toHaveBeenCalledTimes(1);
      expect(get).toHaveBeenCalledWith(ScheduledControlPlaneService);
      expect(close).toHaveBeenCalledTimes(1);
      expect(harness.out).toEqual([]);
      expect(harness.err).toEqual([
        'cron job drain refused: this BrightPath release is not authorized to run jobs in a restricted runtime',
      ]);
    },
  );

  it('still runs a job in an unrestricted runtime', async () => {
    const close = jest.fn().mockResolvedValue(undefined);
    const get = jest.fn().mockImplementation(() => ({
      run: jest.fn().mockResolvedValue({ ok: true }),
    }));
    const harness = makeDeps(contextWith(get, close));

    const code = await runCronCli(['audit-integrity'], {
      ...harness.deps,
      environment: { NODE_ENV: 'development' },
    });

    expect(code).toBe(0);
    expect(harness.createContext).toHaveBeenCalledTimes(1);
  });
});
