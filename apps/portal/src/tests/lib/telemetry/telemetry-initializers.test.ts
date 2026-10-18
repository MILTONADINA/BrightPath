/**
 * INV-SEC-032 — every initialiser path consults the same gate.
 *
 * Four paths can start a browser telemetry SDK: `initSentry` (entry point and
 * cookie consent), the error reporter (which initialises on module load),
 * `initPostHog`, and the monitoring service's provider registry. For each, a
 * credential plus an explicit build flag must still start nothing while the
 * recorded decision is pending or omits the provider, and the permitted path
 * must still start it (INV-SEC-003: the guard must not simply deny everything).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const decisionState = vi.hoisted(() => ({
  current: { status: 'PENDING' } as {
    status: string;
    permitted?: string[];
  },
}));

vi.mock('@/lib/telemetry/telemetry-decision', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/lib/telemetry/telemetry-decision')>();
  return {
    ...actual,
    get TELEMETRY_DECISION() {
      return decisionState.current;
    },
  };
});

vi.mock('@sentry/browser', () => ({
  init: vi.fn(),
  captureException: vi.fn(),
  setUser: vi.fn(),
  setTag: vi.fn(),
  setContext: vi.fn(),
  addBreadcrumb: vi.fn(),
  withScope: vi.fn((callback: (scope: unknown) => void) => callback({ setExtras: vi.fn() })),
}));

vi.mock('posthog-js', () => ({
  default: {
    init: vi.fn(),
    identify: vi.fn(),
    capture: vi.fn(),
    reset: vi.fn(),
    group: vi.fn(),
    opt_out_capturing: vi.fn(),
  },
}));

vi.mock('@/lib/monitoring/providers/init', () => ({
  initializeSentry: vi.fn().mockResolvedValue(undefined),
  initializeLogRocket: vi.fn().mockResolvedValue(undefined),
  initializeDatadog: vi.fn().mockResolvedValue(undefined),
  initializeBugsnag: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

const DSN = 'https://abc123@o1.ingest.sentry.io/1';
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

function decide(permitted: string[] | null): void {
  decisionState.current =
    permitted === null ? { status: 'PENDING' } : { status: 'DECIDED', permitted };
}

function stubBuild(flags: { sentry?: string; posthog?: string }): void {
  vi.stubEnv('VITE_SENTRY_DSN', DSN);
  vi.stubEnv('VITE_SENTRY_FORCE_DEV', 'true');
  vi.stubEnv('VITE_POSTHOG_KEY', 'phc_example');
  vi.stubEnv('VITE_TELEMETRY_SENTRY_ENABLED', flags.sentry);
  vi.stubEnv('VITE_TELEMETRY_POSTHOG_ENABLED', flags.posthog);
}

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  decide(null);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('initSentry', () => {
  async function run() {
    const Sentry = await import('@sentry/browser');
    const { initSentry } = await import('@/lib/monitoring/sentry');
    await initSentry();
    return Sentry;
  }

  it('starts nothing while the decision is pending, even with a DSN and the flag', async () => {
    stubBuild({ sentry: 'true', posthog: 'true' });
    decide(null);
    expect((await run()).init).not.toHaveBeenCalled();
  });

  it('starts nothing when the decision permits only another provider', async () => {
    stubBuild({ sentry: 'true', posthog: 'true' });
    decide(['posthog']);
    expect((await run()).init).not.toHaveBeenCalled();
  });

  it('starts nothing when the decision permits it but the build does not enable it', async () => {
    stubBuild({ sentry: undefined, posthog: 'true' });
    decide(['sentry', 'posthog']);
    expect((await run()).init).not.toHaveBeenCalled();
  });

  it('starts Sentry when the decision permits it and the build enables it', async () => {
    stubBuild({ sentry: 'true' });
    decide(['sentry']);
    const Sentry = await run();
    expect(Sentry.init).toHaveBeenCalledTimes(1);
    expect(vi.mocked(Sentry.init).mock.calls[0][0]).toEqual(
      expect.objectContaining({ dsn: DSN }),
    );
  });
});

describe('initPostHog', () => {
  async function run() {
    const { default: posthog } = await import('posthog-js');
    const { initPostHog } = await import('@/lib/posthog');
    initPostHog();
    return posthog;
  }

  it('starts nothing while the decision is pending, even with a key and the flag', async () => {
    stubBuild({ sentry: 'true', posthog: 'true' });
    decide(null);
    expect((await run()).init).not.toHaveBeenCalled();
  });

  it('starts nothing when the decision permits only another provider', async () => {
    stubBuild({ sentry: 'true', posthog: 'true' });
    decide(['sentry']);
    expect((await run()).init).not.toHaveBeenCalled();
  });

  it('starts nothing when the decision permits it but the build does not enable it', async () => {
    stubBuild({ sentry: 'true', posthog: 'false' });
    decide(['sentry', 'posthog']);
    expect((await run()).init).not.toHaveBeenCalled();
  });

  it('starts PostHog when the decision permits it and the build enables it', async () => {
    stubBuild({ posthog: 'true' });
    decide(['posthog']);
    const posthog = await run();
    expect(posthog.init).toHaveBeenCalledTimes(1);
    expect(vi.mocked(posthog.init).mock.calls[0][0]).toBe('phc_example');
  });
});

describe('the error reporter, which initialises when its module loads', () => {
  async function load() {
    vi.stubEnv('PROD', true);
    const Sentry = await import('@sentry/browser');
    await import('@/lib/monitoring/errorReporting/reporter');
    await settle();
    return Sentry;
  }

  it('starts nothing while the decision is pending, even in production with a DSN and the flag', async () => {
    stubBuild({ sentry: 'true' });
    decide(null);
    expect((await load()).init).not.toHaveBeenCalled();
  });

  it('starts nothing when the build does not enable it', async () => {
    stubBuild({ sentry: undefined });
    decide(['sentry']);
    expect((await load()).init).not.toHaveBeenCalled();
  });

  it('starts Sentry in production when the decision permits it and the build enables it', async () => {
    stubBuild({ sentry: 'true' });
    decide(['sentry']);
    const Sentry = await load();
    expect(Sentry.init).toHaveBeenCalledTimes(1);
    expect(vi.mocked(Sentry.init).mock.calls[0][0]).toEqual(
      expect.objectContaining({ dsn: DSN }),
    );
  });
});

describe('the monitoring service provider registry', () => {
  async function run(provider: 'sentry' | 'logrocket' | 'datadog' | 'bugsnag') {
    const providers = await import('@/lib/monitoring/providers/init');
    const { monitoring } = await import('@/lib/monitoring');
    await monitoring.initialize({ provider, dsn: 'configured-in-settings' });
    return providers;
  }

  it('starts no provider while the decision is pending', async () => {
    stubBuild({ sentry: 'true', posthog: 'true' });
    decide(null);
    for (const provider of ['sentry', 'logrocket', 'datadog', 'bugsnag'] as const) {
      vi.resetModules();
      const providers = await run(provider);
      expect(providers.initializeSentry).not.toHaveBeenCalled();
      expect(providers.initializeLogRocket).not.toHaveBeenCalled();
      expect(providers.initializeDatadog).not.toHaveBeenCalled();
      expect(providers.initializeBugsnag).not.toHaveBeenCalled();
    }
  });

  it('never starts a provider the gate does not know, whatever is decided', async () => {
    stubBuild({ sentry: 'true', posthog: 'true' });
    decide(['sentry', 'posthog']);
    for (const provider of ['logrocket', 'datadog', 'bugsnag'] as const) {
      vi.resetModules();
      const providers = await run(provider);
      expect(providers.initializeLogRocket).not.toHaveBeenCalled();
      expect(providers.initializeDatadog).not.toHaveBeenCalled();
      expect(providers.initializeBugsnag).not.toHaveBeenCalled();
    }
  });

  it('starts the Sentry registry entry only when the gate permits it', async () => {
    stubBuild({ sentry: 'true' });
    decide(['sentry']);
    const providers = await run('sentry');
    expect(providers.initializeSentry).toHaveBeenCalledTimes(1);
  });
});
