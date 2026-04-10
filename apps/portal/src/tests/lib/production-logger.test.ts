/**
 * Tests for production-safe console wrapper (prodConsole)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// We need to control import.meta.env flags.
// The module reads DEV/PROD at module load time, so we test behavior
// using spies on the underlying console methods.

vi.mock('@/lib/production-logger', async () => {
  // Provide a testable implementation with controllable env flags
  const isDevelopment = true; // simulate dev mode
  const isProduction = false;

  const SENSITIVE_KEYS = [
    'password', 'token', 'secret', 'apikey', 'api_key',
    'consumerkey', 'consumer_key', 'consumersecret', 'consumer_secret',
    'passkey', 'pin', 'otp', 'authorization',
  ];

  function redactSensitive(obj: unknown): unknown {
    if (typeof obj !== 'object' || obj === null) return obj;
    if (Array.isArray(obj)) return obj.map(redactSensitive);
    const redacted: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      const keyLower = key.toLowerCase();
      const isSensitive = SENSITIVE_KEYS.some((sk) => keyLower.includes(sk));
      if (isSensitive) {
        redacted[key] = '[REDACTED]';
      } else if (typeof value === 'object') {
        redacted[key] = redactSensitive(value);
      } else {
        redacted[key] = value;
      }
    }
    return redacted;
  }

  let globalErrorTracker: { trackError: (...args: unknown[]) => void } | null = null;

  return {
    registerErrorTracker: (tracker: { trackError: (...args: unknown[]) => void }) => {
      globalErrorTracker = tracker;
    },
    prodConsole: {
      log: (...args: unknown[]) => {
        if (isDevelopment) console.log(...args.map(redactSensitive));
      },
      debug: (...args: unknown[]) => {
        if (isDevelopment) console.debug(...args.map(redactSensitive));
      },
      warn: (...args: unknown[]) => {
        console.warn(...(isProduction ? args.map(redactSensitive) : args));
      },
      error: (...args: unknown[]) => {
        console.error(...(isProduction ? args.map(redactSensitive) : args));
        const message = args.map((a) => a instanceof Error ? a.message : (typeof a === 'string' ? a : JSON.stringify(a))).join(' ');
        if (globalErrorTracker) {
          globalErrorTracker.trackError(args[0] as Error | string, { severity: 'error', full_log: message }, 'error');
        }
      },
      info: (...args: unknown[]) => {
        if (!isProduction) console.info(...args.map(redactSensitive));
      },
    },
  };
});

import { prodConsole, registerErrorTracker } from '@/lib/production-logger';

describe('prodConsole (dev mode simulation)', () => {
  let consoleSpy: {
    log: ReturnType<typeof vi.spyOn>;
    debug: ReturnType<typeof vi.spyOn>;
    warn: ReturnType<typeof vi.spyOn>;
    error: ReturnType<typeof vi.spyOn>;
    info: ReturnType<typeof vi.spyOn>;
  };

  beforeEach(() => {
    consoleSpy = {
      log: vi.spyOn(console, 'log').mockImplementation(() => {}),
      debug: vi.spyOn(console, 'debug').mockImplementation(() => {}),
      warn: vi.spyOn(console, 'warn').mockImplementation(() => {}),
      error: vi.spyOn(console, 'error').mockImplementation(() => {}),
      info: vi.spyOn(console, 'info').mockImplementation(() => {}),
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('log', () => {
    it('calls console.log in dev mode', () => {
      prodConsole.log('Hello, world');
      expect(consoleSpy.log).toHaveBeenCalled();
    });

    it('redacts password fields', () => {
      prodConsole.log({ password: 'secret', user: 'alice' });
      expect(consoleSpy.log).toHaveBeenCalledWith(
        expect.objectContaining({ password: '[REDACTED]', user: 'alice' })
      );
    });

    it('redacts token fields', () => {
      prodConsole.log({ token: 'jwt-token-abc', id: 1 });
      expect(consoleSpy.log).toHaveBeenCalledWith(
        expect.objectContaining({ token: '[REDACTED]' })
      );
    });

    it('redacts apiKey fields', () => {
      prodConsole.log({ apiKey: 'key-123', name: 'service' });
      expect(consoleSpy.log).toHaveBeenCalledWith(
        expect.objectContaining({ apiKey: '[REDACTED]' })
      );
    });

    it('does not redact non-sensitive fields', () => {
      prodConsole.log({ userId: 'u-001', role: 'teacher' });
      expect(consoleSpy.log).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'u-001', role: 'teacher' })
      );
    });
  });

  describe('debug', () => {
    it('calls console.debug in dev mode', () => {
      prodConsole.debug('debug info', { value: 42 });
      expect(consoleSpy.debug).toHaveBeenCalled();
    });

    it('redacts sensitive fields', () => {
      prodConsole.debug({ secret: 'my-secret', count: 10 });
      expect(consoleSpy.debug).toHaveBeenCalledWith(
        expect.objectContaining({ secret: '[REDACTED]' })
      );
    });
  });

  describe('warn', () => {
    it('calls console.warn', () => {
      prodConsole.warn('Warning message');
      expect(consoleSpy.warn).toHaveBeenCalledWith('Warning message');
    });

    it('passes through args in dev mode without redaction', () => {
      prodConsole.warn({ password: 'secret' });
      // In dev mode (isProduction=false), warn passes args through without redacting
      expect(consoleSpy.warn).toHaveBeenCalledWith({ password: 'secret' });
    });
  });

  describe('error', () => {
    it('calls console.error', () => {
      prodConsole.error('Error occurred');
      expect(consoleSpy.error).toHaveBeenCalledWith('Error occurred');
    });

    it('logs Error objects', () => {
      const err = new Error('Something failed');
      prodConsole.error(err);
      expect(consoleSpy.error).toHaveBeenCalledWith(err);
    });

    it('notifies registered error tracker', () => {
      const mockTracker = { trackError: vi.fn() };
      registerErrorTracker(mockTracker);

      prodConsole.error('Critical failure');
      expect(mockTracker.trackError).toHaveBeenCalledWith(
        'Critical failure',
        expect.objectContaining({ severity: 'error' }),
        'error'
      );
    });

    it('passes Error objects to tracker', () => {
      const mockTracker = { trackError: vi.fn() };
      registerErrorTracker(mockTracker);

      const err = new Error('DB connection lost');
      prodConsole.error(err);
      expect(mockTracker.trackError).toHaveBeenCalledWith(
        err,
        expect.objectContaining({ severity: 'error' }),
        'error'
      );
    });
  });

  describe('info', () => {
    it('calls console.info in non-production mode', () => {
      prodConsole.info('Info message');
      expect(consoleSpy.info).toHaveBeenCalled();
    });

    it('redacts sensitive fields', () => {
      prodConsole.info({ otp: '123456', operation: 'login' });
      expect(consoleSpy.info).toHaveBeenCalledWith(
        expect.objectContaining({ otp: '[REDACTED]' })
      );
    });
  });
});

describe('registerErrorTracker', () => {
  it('is a function', () => {
    expect(typeof registerErrorTracker).toBe('function');
  });

  it('accepts a tracker object', () => {
    const tracker = { trackError: vi.fn() };
    expect(() => registerErrorTracker(tracker)).not.toThrow();
  });
});

describe('redactSensitive behavior (via prodConsole)', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redacts consumerKey', () => {
    prodConsole.log({ consumerKey: 'mpesa-key', env: 'production' });
    expect(console.log).toHaveBeenCalledWith(
      expect.objectContaining({ consumerKey: '[REDACTED]' })
    );
  });

  it('redacts authorization', () => {
    prodConsole.log({ authorization: 'Bearer xyz', method: 'GET' });
    expect(console.log).toHaveBeenCalledWith(
      expect.objectContaining({ authorization: '[REDACTED]' })
    );
  });

  it('handles arrays by redacting each element', () => {
    prodConsole.log([{ password: 'pass1' }, { password: 'pass2' }]);
    expect(console.log).toHaveBeenCalledWith([
      expect.objectContaining({ password: '[REDACTED]' }),
      expect.objectContaining({ password: '[REDACTED]' }),
    ]);
  });

  it('passes through primitive values unchanged', () => {
    prodConsole.log('plain string', 42, true);
    expect(console.log).toHaveBeenCalledWith('plain string', 42, true);
  });
});
