/**
 * Tests for the production-safe console wrapper (prodConsole).
 *
 * These bind to the SHIPPED module (`apps/portal/src/lib/production-logger.ts`).
 * The previous version of this file `vi.mock`-ed that exact specifier with a
 * re-implemented redactor, so every assertion ran against an in-test copy and
 * the real module had no coverage at all. The copies had already drifted: the
 * fake lower-cased its SENSITIVE_KEYS, the shipped list did not, so the shipped
 * redactor was leaking `apiKey`/`consumerKey` in plain text while this suite
 * stayed green. Do not mock the module under test here.
 *
 * `isDevelopment`/`isProduction` are captured once at module-load time, so each
 * mode is obtained through `loadLogger()`: stub the env flags, reset the module
 * registry, then dynamic-import a fresh copy. That also gives every test a
 * fresh module-level `globalErrorTracker` instead of leaking one across tests.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

type ProductionLogger = typeof import('@/lib/production-logger');

/** Load a fresh copy of the real module with DEV/PROD pinned to `mode`. */
async function loadLogger(mode: 'development' | 'production'): Promise<ProductionLogger> {
  vi.stubEnv('DEV', mode === 'development');
  vi.stubEnv('PROD', mode === 'production');
  vi.resetModules();
  return import('@/lib/production-logger');
}

function spyOnConsole() {
  return {
    log: vi.spyOn(console, 'log').mockImplementation(() => {}),
    debug: vi.spyOn(console, 'debug').mockImplementation(() => {}),
    warn: vi.spyOn(console, 'warn').mockImplementation(() => {}),
    error: vi.spyOn(console, 'error').mockImplementation(() => {}),
    info: vi.spyOn(console, 'info').mockImplementation(() => {}),
  };
}

type ConsoleSpies = ReturnType<typeof spyOnConsole>;

describe('prodConsole — development mode', () => {
  let consoleSpy: ConsoleSpies;
  let prodConsole: ProductionLogger['prodConsole'];
  let registerErrorTracker: ProductionLogger['registerErrorTracker'];

  beforeEach(async () => {
    consoleSpy = spyOnConsole();
    ({ prodConsole, registerErrorTracker } = await loadLogger('development'));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  describe('log', () => {
    it('calls console.log in dev mode', () => {
      prodConsole.log('Hello, world');
      expect(consoleSpy.log).toHaveBeenCalled();
    });

    it('redacts password fields', () => {
      prodConsole.log({ password: 'secret', user: 'alice' });
      expect(consoleSpy.log).toHaveBeenCalledWith({ password: '[REDACTED]', user: 'alice' });
    });

    it('redacts token fields', () => {
      prodConsole.log({ token: 'jwt-token-abc', id: 1 });
      expect(consoleSpy.log).toHaveBeenCalledWith({ token: '[REDACTED]', id: 1 });
    });

    it('redacts apiKey fields (camelCase key vs lower-cased match list)', () => {
      prodConsole.log({ apiKey: 'key-123', name: 'service' });
      expect(consoleSpy.log).toHaveBeenCalledWith({ apiKey: '[REDACTED]', name: 'service' });
    });

    it('redacts snake_case api_key fields', () => {
      prodConsole.log({ api_key: 'key-123' });
      expect(consoleSpy.log).toHaveBeenCalledWith({ api_key: '[REDACTED]' });
    });

    it('redacts M-Pesa consumerKey / consumerSecret credentials', () => {
      prodConsole.log({ consumerKey: 'mpesa-key', consumerSecret: 'mpesa-secret', env: 'sandbox' });
      expect(consoleSpy.log).toHaveBeenCalledWith({
        consumerKey: '[REDACTED]',
        consumerSecret: '[REDACTED]',
        env: 'sandbox',
      });
    });

    it('redacts authorization headers', () => {
      prodConsole.log({ authorization: 'Bearer xyz', method: 'GET' });
      expect(consoleSpy.log).toHaveBeenCalledWith({ authorization: '[REDACTED]', method: 'GET' });
    });

    it('matches sensitive keys as substrings, case-insensitively', () => {
      prodConsole.log({ userPassword: 'p', ACCESS_TOKEN: 't', refresh_token: 'r' });
      expect(consoleSpy.log).toHaveBeenCalledWith({
        userPassword: '[REDACTED]',
        ACCESS_TOKEN: '[REDACTED]',
        refresh_token: '[REDACTED]',
      });
    });

    it('does not redact non-sensitive fields', () => {
      prodConsole.log({ userId: 'u-001', role: 'teacher' });
      expect(consoleSpy.log).toHaveBeenCalledWith({ userId: 'u-001', role: 'teacher' });
    });

    it('redacts nested objects', () => {
      prodConsole.log({ request: { headers: { authorization: 'Bearer xyz' }, url: '/api' } });
      expect(consoleSpy.log).toHaveBeenCalledWith({
        request: { headers: { authorization: '[REDACTED]' }, url: '/api' },
      });
    });

    it('redacts each element of an array', () => {
      prodConsole.log([{ password: 'pass1' }, { password: 'pass2' }]);
      expect(consoleSpy.log).toHaveBeenCalledWith([
        { password: '[REDACTED]' },
        { password: '[REDACTED]' },
      ]);
    });

    it('passes primitive values through unchanged', () => {
      prodConsole.log('plain string', 42, true);
      expect(consoleSpy.log).toHaveBeenCalledWith('plain string', 42, true);
    });

    it('passes null through unchanged', () => {
      prodConsole.log(null, { nested: null });
      expect(consoleSpy.log).toHaveBeenCalledWith(null, { nested: null });
    });
  });

  describe('debug', () => {
    it('calls console.debug in dev mode', () => {
      prodConsole.debug('debug info', { value: 42 });
      expect(consoleSpy.debug).toHaveBeenCalledWith('debug info', { value: 42 });
    });

    it('redacts sensitive fields', () => {
      prodConsole.debug({ secret: 'my-secret', count: 10 });
      expect(consoleSpy.debug).toHaveBeenCalledWith({ secret: '[REDACTED]', count: 10 });
    });
  });

  describe('warn', () => {
    it('calls console.warn', () => {
      prodConsole.warn('Warning message');
      expect(consoleSpy.warn).toHaveBeenCalledWith('Warning message');
    });

    it('passes args through without redaction in dev mode', () => {
      prodConsole.warn({ password: 'secret' });
      expect(consoleSpy.warn).toHaveBeenCalledWith({ password: 'secret' });
    });

    it('does not notify the error tracker in dev mode', () => {
      const tracker = { trackError: vi.fn() };
      registerErrorTracker(tracker);

      prodConsole.warn('just a dev warning');
      expect(tracker.trackError).not.toHaveBeenCalled();
    });
  });

  describe('error', () => {
    it('calls console.error with unredacted args in dev mode', () => {
      prodConsole.error('Error occurred');
      expect(consoleSpy.error).toHaveBeenCalledWith('Error occurred');
    });

    it('logs Error objects as-is', () => {
      const err = new Error('Something failed');
      prodConsole.error(err);
      expect(consoleSpy.error).toHaveBeenCalledWith(err);
    });

    it('notifies a registered error tracker', () => {
      const tracker = { trackError: vi.fn() };
      registerErrorTracker(tracker);

      prodConsole.error('Critical failure');
      expect(tracker.trackError).toHaveBeenCalledWith(
        'Critical failure',
        { severity: 'error', full_log: 'Critical failure' },
        'error'
      );
    });

    it('passes Error objects to the tracker', () => {
      const tracker = { trackError: vi.fn() };
      registerErrorTracker(tracker);

      const err = new Error('DB connection lost');
      prodConsole.error(err);
      expect(tracker.trackError).toHaveBeenCalledWith(
        err,
        { severity: 'error', full_log: 'DB connection lost' },
        'error'
      );
    });

    it('picks the Error out of mixed args rather than the leading string', () => {
      const tracker = { trackError: vi.fn() };
      registerErrorTracker(tracker);

      const err = new Error('boom');
      prodConsole.error('while saving attendance', err);
      expect(tracker.trackError).toHaveBeenCalledWith(
        err,
        expect.objectContaining({ full_log: 'while saving attendance boom' }),
        'error'
      );
    });

    it('does not throw when no tracker is registered', () => {
      expect(() => prodConsole.error('no tracker here')).not.toThrow();
      expect(consoleSpy.error).toHaveBeenCalledWith('no tracker here');
    });
  });

  describe('info', () => {
    it('calls console.info in non-production mode', () => {
      prodConsole.info('Info message');
      expect(consoleSpy.info).toHaveBeenCalledWith('Info message');
    });

    it('redacts sensitive fields', () => {
      prodConsole.info({ otp: '123456', operation: 'login' });
      expect(consoleSpy.info).toHaveBeenCalledWith({ otp: '[REDACTED]', operation: 'login' });
    });
  });
});

describe('prodConsole — production mode', () => {
  let consoleSpy: ConsoleSpies;
  let prodConsole: ProductionLogger['prodConsole'];
  let registerErrorTracker: ProductionLogger['registerErrorTracker'];

  beforeEach(async () => {
    consoleSpy = spyOnConsole();
    ({ prodConsole, registerErrorTracker } = await loadLogger('production'));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  // Silence in production is what proves the real module is under test: a
  // static test double could not change behaviour with the env flags.
  it('log is silent in production', () => {
    prodConsole.log('Hello, world', { password: 'secret' });
    expect(consoleSpy.log).not.toHaveBeenCalled();
  });

  it('debug is silent in production', () => {
    prodConsole.debug('debug info');
    expect(consoleSpy.debug).not.toHaveBeenCalled();
  });

  it('info is silent in production', () => {
    prodConsole.info('Info message');
    expect(consoleSpy.info).not.toHaveBeenCalled();
  });

  it('warn still logs, but redacted', () => {
    prodConsole.warn('payment failed', { consumerKey: 'mpesa-key', password: 'hunter2', code: 500 });
    expect(consoleSpy.warn).toHaveBeenCalledWith('payment failed', {
      consumerKey: '[REDACTED]',
      password: '[REDACTED]',
      code: 500,
    });
  });

  it('warn notifies the error tracker at warning severity', () => {
    const tracker = { trackError: vi.fn() };
    registerErrorTracker(tracker);

    prodConsole.warn('slow request');
    expect(tracker.trackError).toHaveBeenCalledWith(
      expect.any(String),
      { severity: 'warning' },
      'warning'
    );
  });

  it('error still logs, but redacted', () => {
    prodConsole.error({ apiKey: 'key-123', endpoint: '/api/pay' });
    expect(consoleSpy.error).toHaveBeenCalledWith({ apiKey: '[REDACTED]', endpoint: '/api/pay' });
  });

  it('error notifies the error tracker at error severity', () => {
    const tracker = { trackError: vi.fn() };
    registerErrorTracker(tracker);

    const err = new Error('gateway timeout');
    prodConsole.error(err);
    expect(tracker.trackError).toHaveBeenCalledWith(
      err,
      expect.objectContaining({ severity: 'error' }),
      'error'
    );
  });
});

describe('registerErrorTracker', () => {
  let prodConsole: ProductionLogger['prodConsole'];
  let registerErrorTracker: ProductionLogger['registerErrorTracker'];

  beforeEach(async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    ({ prodConsole, registerErrorTracker } = await loadLogger('development'));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('is a function', () => {
    expect(typeof registerErrorTracker).toBe('function');
  });

  it('accepts a tracker object', () => {
    const tracker = { trackError: vi.fn() };
    expect(() => registerErrorTracker(tracker)).not.toThrow();
  });

  it('replaces a previously registered tracker', () => {
    const first = { trackError: vi.fn() };
    const second = { trackError: vi.fn() };
    registerErrorTracker(first);
    registerErrorTracker(second);

    prodConsole.error('only the latest tracker should see this');
    expect(first.trackError).not.toHaveBeenCalled();
    expect(second.trackError).toHaveBeenCalledTimes(1);
  });

  it('starts each module load with no tracker registered', () => {
    // Guards the fresh-import discipline above: a tracker leaked from a prior
    // test would keep receiving events and quietly cross-contaminate suites.
    const tracker = { trackError: vi.fn() };
    prodConsole.error('before any registration');
    registerErrorTracker(tracker);
    expect(tracker.trackError).not.toHaveBeenCalled();
  });
});

describe('error-tracker payload redaction', () => {
  it('REGRESSION: never ships raw credentials to the tracker', async () => {
    // warn/error redacted the CONSOLE but built the tracker payload from the
    // raw args, so a consumerKey scrubbed from stdout still reached analytics —
    // a longer-lived, more widely-readable sink than the console it was
    // protected from.
    const { prodConsole, registerErrorTracker } = await loadLogger('production');
    const trackError = vi.fn();
    registerErrorTracker({ trackError });

    prodConsole.warn('daraja failed', { consumerKey: 'CK-live-123', shortcode: '4001' });

    const payload = JSON.stringify(trackError.mock.calls[0]);
    expect(payload).not.toContain('CK-live-123');
    expect(payload).toContain('[REDACTED]');
    // Non-sensitive context must survive, or the payload is useless.
    expect(payload).toContain('4001');
  });

  it('REGRESSION: keeps the Error message and stack through redaction', async () => {
    // redactSensitive used to flatten an Error to {} — its own properties are
    // non-enumerable — destroying exactly what the error was logged for.
    const { prodConsole, registerErrorTracker } = await loadLogger('production');
    const trackError = vi.fn();
    registerErrorTracker({ trackError });

    const boom = new Error('gateway exploded');
    prodConsole.error(boom, { password: 'hunter2' });

    const [errorArg, context] = trackError.mock.calls[0];
    expect(errorArg).toBeInstanceOf(Error);
    expect((errorArg as Error).message).toBe('gateway exploded');
    expect(JSON.stringify(context)).not.toContain('hunter2');
  });
});

describe('axios-shaped errors', () => {
  /** Minimal stand-in for AxiosError: an Error subclass with OWN ENUMERABLE props. */
  class FakeAxiosError extends Error {
    config: { headers: Record<string, string> };
    code: string;
    constructor() {
      super('Request failed with status code 401');
      this.name = 'AxiosError';
      this.code = 'ERR_BAD_REQUEST';
      this.config = { headers: { Authorization: 'Bearer live.jwt.value' } };
    }
  }

  it('REGRESSION: redacts the Bearer token on an axios error in production', async () => {
    // An `instanceof Error` early-return used to skip redaction entirely. That
    // is safe for a plain Error (no own enumerable props) and wrong for
    // AxiosError, which carries config.headers.Authorization — the live
    // Supabase token — as an own enumerable property.
    const { prodConsole } = await loadLogger('production');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    prodConsole.error('request failed', new FakeAxiosError());

    const printed = JSON.stringify(spy.mock.calls);
    expect(printed).not.toContain('live.jwt.value');
    expect(printed).toContain('[REDACTED]');
    spy.mockRestore();
  });

  it('keeps the message, stack and prototype so the error is still diagnosable', async () => {
    const { prodConsole } = await loadLogger('production');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const original = new FakeAxiosError();
    prodConsole.error(original);

    const logged = spy.mock.calls[0][0] as Error & { code?: string };
    expect(logged).toBeInstanceOf(Error);
    expect(logged.message).toBe('Request failed with status code 401');
    expect(typeof logged.stack).toBe('string');
    // Non-sensitive own properties survive — redaction must not blank the
    // diagnostic context.
    expect(logged.code).toBe('ERR_BAD_REQUEST');
    spy.mockRestore();
  });

  it('still returns a plain Error untouched (no own enumerable properties)', async () => {
    const { prodConsole } = await loadLogger('production');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const plain = new Error('plain boom');
    prodConsole.error(plain);

    expect(spy.mock.calls[0][0]).toBe(plain);
    spy.mockRestore();
  });
});
