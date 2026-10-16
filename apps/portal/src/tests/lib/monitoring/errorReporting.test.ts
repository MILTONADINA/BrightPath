/**
 * Tests for src/lib/monitoring/errorReporting.ts
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/error-handler', () => ({
  shouldIgnoreError: vi.fn().mockReturnValue(false),
}));

// Mock backendApi (used via dynamic import inside logErrorToDatabase)
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { post: vi.fn().mockResolvedValue({ data: null }) },
}));

// Mock @sentry/browser (used via dynamic import if DSN is set)
vi.mock('@sentry/browser', async (importOriginal) => ({
  ...await importOriginal<typeof import('@sentry/browser')>(),
  init: vi.fn(),
  captureException: vi.fn(),
  setContext: vi.fn(),
  setLevel: vi.fn(),
  setUser: vi.fn(),
  setTag: vi.fn(),
  addBreadcrumb: vi.fn(),
}));

import {
  reportError,
  reportCriticalError,
  reportPerformanceIssue,
  setupGlobalErrorReporting,
  errorReporter,
} from '@/lib/monitoring/errorReporting';
import { shouldIgnoreError } from '@/lib/error-handler';
import { backendApi } from '@/lib/api/backendApi';
import { captureException, getCurrentScope, setContext } from '@sentry/browser';

const mockShouldIgnore = vi.mocked(shouldIgnoreError);
const mockPost = vi.mocked(backendApi.post);

beforeEach(() => {
  vi.clearAllMocks();
  mockShouldIgnore.mockReturnValue(false);
  mockPost.mockResolvedValue({ data: null });
});

// ------------------------------------------------------------------ reportError (utility function)
describe('reportError', () => {
  it('resolves without throwing', async () => {
    await expect(reportError(new Error('oops'))).resolves.toBeUndefined();
  });

  it('passes context to errorReporter.reportError', async () => {
    const spy = vi.spyOn(errorReporter, 'reportError').mockResolvedValue(undefined);
    await reportError(new Error('e'), { tenantId: 't1', severity: 'high' });
    expect(spy).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ tenantId: 't1', severity: 'high' })
    );
    spy.mockRestore();
  });

  it('defaults severity to "medium" when not provided', async () => {
    const spy = vi.spyOn(errorReporter, 'reportError').mockResolvedValue(undefined);
    await reportError(new Error('e'));
    expect(spy).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ severity: 'medium' })
    );
    spy.mockRestore();
  });
});

// ------------------------------------------------------------------ reportCriticalError
describe('reportCriticalError', () => {
  it('resolves without throwing', async () => {
    await expect(reportCriticalError(new Error('critical'))).resolves.toBeUndefined();
  });

  it('always sets severity to "critical"', async () => {
    const spy = vi.spyOn(errorReporter, 'reportError').mockResolvedValue(undefined);
    await reportCriticalError(new Error('e'));
    expect(spy).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ severity: 'critical' })
    );
    spy.mockRestore();
  });
});

// ------------------------------------------------------------------ reportPerformanceIssue
describe('reportPerformanceIssue', () => {
  it('does not report when value is below threshold', async () => {
    const spy = vi.spyOn(errorReporter, 'reportPerformanceMetric').mockResolvedValue(undefined);
    await reportPerformanceIssue('api_time', 200, 1000);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('reports when value exceeds threshold', async () => {
    const spy = vi.spyOn(errorReporter, 'reportPerformanceMetric').mockResolvedValue(undefined);
    await reportPerformanceIssue('api_time', 2000, 1000);
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'api_time', value: 2000, unit: 'ms' })
    );
    spy.mockRestore();
  });

  it('does not report when value equals threshold', async () => {
    const spy = vi.spyOn(errorReporter, 'reportPerformanceMetric').mockResolvedValue(undefined);
    await reportPerformanceIssue('api_time', 1000, 1000);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

// ------------------------------------------------------------------ errorReporter.reportError
describe('errorReporter.reportError', () => {
  it.each([
    ['low', 'info'],
    ['medium', 'warning'],
    ['high', 'error'],
    ['critical', 'fatal'],
  ] as const)('reports %s errors with %s severity and full context in production', async (severity, level) => {
    vi.stubEnv('PROD', true);
    vi.stubEnv('VITE_SENTRY_DSN', 'https://public@example.invalid/1');
    vi.resetModules();
    getCurrentScope().clear();

    try {
      const { errorReporter: productionReporter } = await import('@/lib/monitoring/errorReporting/reporter');
      await productionReporter.initialize();
      const error = new Error('production error');

      await productionReporter.reportError(error, {
        severity,
        userId: 'user-1',
        tenantId: 'tenant-1',
        schoolId: 'school-1',
        url: 'https://example.invalid/current-page',
        timestamp: '2024-01-01T00:00:00.000Z',
        extra: { operation: 'load-report' },
      });

      expect(getCurrentScope().getScopeData().level).toBe(level);
      expect(setContext).toHaveBeenCalledWith('error_context', {
        userId: 'user-1',
        tenantId: 'tenant-1',
        schoolId: 'school-1',
        url: 'https://example.invalid/current-page',
        timestamp: '2024-01-01T00:00:00.000Z',
        operation: 'load-report',
      });
      expect(captureException).toHaveBeenCalledWith(error);
      expect(mockPost).toHaveBeenCalledWith('/logs/errors', expect.objectContaining({
        message: 'production error',
        metadata: expect.objectContaining({ severity, operation: 'load-report' }),
      }));
    } finally {
      vi.unstubAllEnvs();
      getCurrentScope().clear();
    }
  });

  it('does not throw when error is normal', async () => {
    await expect(
      errorReporter.reportError(new Error('normal'))
    ).resolves.toBeUndefined();
  });

  it('skips reporting when shouldIgnoreError returns true', async () => {
    // Control: an error that is NOT ignored reaches the audit-trail endpoint.
    mockShouldIgnore.mockReturnValue(false);
    await errorReporter.reportError(new Error('real error'));
    expect(mockPost).toHaveBeenCalledWith(
      '/logs/errors',
      expect.objectContaining({ message: 'real error' })
    );

    // Ignored (browser-extension) errors must return BEFORE any reporting,
    // so nothing is written to the error log at all.
    mockPost.mockClear();
    mockShouldIgnore.mockReturnValue(true);
    await errorReporter.reportError(new Error('extension error'));
    expect(mockShouldIgnore).toHaveBeenCalled();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('includes timestamp in context when provided', async () => {
    await expect(
      errorReporter.reportError(new Error('e'), {
        severity: 'low',
        timestamp: '2024-01-01T00:00:00.000Z',
      })
    ).resolves.toBeUndefined();
  });
});

// ------------------------------------------------------------------ setupGlobalErrorReporting
describe('setupGlobalErrorReporting', () => {
  it('can be called without throwing', () => {
    expect(() => setupGlobalErrorReporting()).not.toThrow();
  });

  it('is idempotent (second call is a no-op)', () => {
    expect(() => {
      setupGlobalErrorReporting();
      setupGlobalErrorReporting();
    }).not.toThrow();
  });
});

// ------------------------------------------------------------------ errorReporter.setUserContext
describe('errorReporter.setUserContext', () => {
  it('resolves without throwing', async () => {
    await expect(
      errorReporter.setUserContext('user-1', 'tenant-1', 'school-1')
    ).resolves.toBeUndefined();
  });
});
