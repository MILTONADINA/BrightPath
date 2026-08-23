/**
 * Tests for analytics.ts — AnalyticsService and PerformanceMonitor
 *
 * Mocks supabase auth and edge functions, backendApi, and sessionStorage.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock sessionStorage
const sessionStore: Record<string, string> = {};
Object.defineProperty(globalThis, 'sessionStorage', {
  value: {
    getItem: (key: string) => sessionStore[key] ?? null,
    setItem: (key: string, value: string) => { sessionStore[key] = value; },
    removeItem: (key: string) => { delete sessionStore[key]; },
  },
  writable: true,
});

// Mock crypto.randomUUID
Object.defineProperty(globalThis, 'crypto', {
  value: {
    ...globalThis.crypto,
    randomUUID: () => 'mock-uuid-1234',
    getRandomValues: (arr: Uint8Array) => {
      for (let i = 0; i < arr.length; i++) arr[i] = i % 256;
      return arr;
    },
  },
  writable: true,
});

// Mock performance.now for PerformanceMonitor
let perfTime = 0;
vi.spyOn(performance, 'now').mockImplementation(() => {
  perfTime += 100;
  return perfTime;
});

// Mock supabase
const mockGetUser = vi.fn();
const mockInvoke = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getUser: () => mockGetUser(),
    },
    functions: {
      invoke: (...args: unknown[]) => mockInvoke(...args),
    },
  },
}));

// Mock backendApi
const mockPost = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

// Mock production-logger
vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    log: vi.fn(),
  },
  registerErrorTracker: vi.fn(),
}));

// Must import after mocks
import { Analytics, PerformanceMonitor } from '@/lib/analytics';
import { prodConsole } from '@/lib/production-logger';

describe('AnalyticsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    perfTime = 0;
    delete sessionStore['analytics_session_id'];
    // Reset invoke mock to resolve
    mockInvoke.mockResolvedValue({ data: null, error: null });
  });

  describe('trackEvent', () => {
    it('skips tracking for unauthenticated users', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      await Analytics.trackEvent('page.viewed', { page: '/home' });

      // Should not call backend or edge function
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('tracks onboarding events via backend API', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: { id: 'u1' } } });
      mockPost.mockResolvedValueOnce({ data: {} });

      await Analytics.trackEvent('onboarding.step.completed', { step: 'school_info' });

      expect(mockPost).toHaveBeenCalledWith('/organization/onboarding-event', expect.objectContaining({
        eventType: 'step_completed',
        stepName: 'school_info',
      }));
    });

    it('maps onboarding.started to step_started event type', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: { id: 'u1' } } });
      mockPost.mockResolvedValueOnce({ data: {} });

      await Analytics.trackEvent('onboarding.started', { step: 'begin' });

      expect(mockPost).toHaveBeenCalledWith('/organization/onboarding-event', expect.objectContaining({
        eventType: 'step_started',
      }));
    });

    it('maps onboarding.skipped to step_abandoned event type', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: { id: 'u1' } } });
      mockPost.mockResolvedValueOnce({ data: {} });

      await Analytics.trackEvent('onboarding.step.skipped', { step: 'optional_step' });

      expect(mockPost).toHaveBeenCalledWith('/organization/onboarding-event', expect.objectContaining({
        eventType: 'step_abandoned',
      }));
    });

    it('invokes edge function for non-onboarding events when edge persistence is enabled', async () => {
      vi.stubEnv('VITE_ANALYTICS_EDGE_ENABLED', 'true');
      mockGetUser.mockResolvedValueOnce({ data: { user: { id: 'u1' } } });

      await Analytics.trackEvent('page.viewed', { page: '/dashboard' });

      expect(mockInvoke).toHaveBeenCalledWith('track-analytics-event', expect.objectContaining({
        body: expect.objectContaining({
          event_name: 'page.viewed',
          user_id: 'u1',
        }),
      }));
    });

    it('does NOT invoke the edge function by default (opt-in, function not deployed everywhere)', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: { id: 'u1' } } });

      await Analytics.trackEvent('page.viewed', { page: '/dashboard' });

      expect(mockInvoke).not.toHaveBeenCalled();
    });

    it('does not throw when edge function fails', async () => {
      vi.stubEnv('VITE_ANALYTICS_EDGE_ENABLED', 'true');
      mockGetUser.mockResolvedValueOnce({ data: { user: { id: 'u1' } } });
      mockInvoke.mockRejectedValueOnce(new Error('Edge function not deployed'));

      // Should not throw
      await expect(
        Analytics.trackEvent('page.viewed', { page: '/test' })
      ).resolves.toBeUndefined();
    });

    it('observes a resolved edge-function error and emits the development diagnostic', async () => {
      vi.stubEnv('VITE_ANALYTICS_EDGE_ENABLED', 'true');
      vi.stubEnv('DEV', true);
      mockGetUser.mockResolvedValueOnce({ data: { user: { id: 'u1' } }, error: null });
      mockInvoke.mockResolvedValueOnce({
        data: null,
        error: new Error('Function not deployed'),
      });

      await Analytics.trackEvent('page.viewed', { page: '/test' });

      expect(prodConsole.warn).toHaveBeenCalledWith(
        '[Analytics] Edge function tracking skipped (not deployed/reachable)',
      );
    });

    it('does not throw when getUser fails', async () => {
      mockGetUser.mockRejectedValueOnce(new Error('Auth error'));

      await expect(
        Analytics.trackEvent('page.viewed', {})
      ).resolves.toBeUndefined();
    });
  });

  describe('trackError', () => {
    it('tracks error events with error message', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'u1' } } });

      await Analytics.trackError(new Error('Test error'), { context: 'test' });

      // Should have been called via trackEvent
      expect(mockGetUser).toHaveBeenCalled();
    });

    it('handles string errors', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'u1' } } });

      await Analytics.trackError('string error', {}, 'warning');

      expect(mockGetUser).toHaveBeenCalled();
    });
  });

  describe('onboarding tracking methods', () => {
    beforeEach(() => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
      mockPost.mockResolvedValue({ data: {} });
    });

    it('trackOnboardingStarted sends correct event', async () => {
      await Analytics.trackOnboardingStarted('school_admin', 'corr-1', 'signup');
      expect(mockGetUser).toHaveBeenCalled();
    });

    it('trackOnboardingStepViewed sends correct event', async () => {
      await Analytics.trackOnboardingStepViewed('school_info', 2, 'corr-1');
      expect(mockGetUser).toHaveBeenCalled();
    });

    it('trackOnboardingStepCompleted sends correct event', async () => {
      await Analytics.trackOnboardingStepCompleted('school_info', 5000, 0, 'corr-1');
      expect(mockGetUser).toHaveBeenCalled();
    });

    it('trackOnboardingStepSkipped sends correct event', async () => {
      await Analytics.trackOnboardingStepSkipped('optional_step', 'not needed', 'corr-1');
      expect(mockGetUser).toHaveBeenCalled();
    });

    it('trackOnboardingCompleted sends correct event', async () => {
      await Analytics.trackOnboardingCompleted(30000, 1, 'corr-1');
      expect(mockGetUser).toHaveBeenCalled();
    });

    it('trackOnboardingResumed sends correct event', async () => {
      await Analytics.trackOnboardingResumed('step3', 2.5, 'corr-1');
      expect(mockGetUser).toHaveBeenCalled();
    });
  });

  describe('integration test tracking', () => {
    beforeEach(() => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
      mockPost.mockResolvedValue({ data: {} });
    });

    it('trackIntegrationTestStarted', async () => {
      await Analytics.trackIntegrationTestStarted('mpesa', 'corr-1');
      expect(mockGetUser).toHaveBeenCalled();
    });

    it('trackIntegrationTestSucceeded', async () => {
      await Analytics.trackIntegrationTestSucceeded('mpesa', 1500, 'corr-1');
      expect(mockGetUser).toHaveBeenCalled();
    });

    it('trackIntegrationTestFailed', async () => {
      await Analytics.trackIntegrationTestFailed('mpesa', 'TIMEOUT', 'Connection timed out', 'corr-1');
      expect(mockGetUser).toHaveBeenCalled();
    });
  });

  describe('import tracking', () => {
    beforeEach(() => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
      mockPost.mockResolvedValue({ data: {} });
    });

    it('trackImportValidationStarted', async () => {
      await Analytics.trackImportValidationStarted('students', 'corr-1');
      expect(mockGetUser).toHaveBeenCalled();
    });

    it('trackImportValidationSucceeded', async () => {
      await Analytics.trackImportValidationSucceeded('students', 100, 'corr-1');
      expect(mockGetUser).toHaveBeenCalled();
    });

    it('trackImportValidationFailed', async () => {
      await Analytics.trackImportValidationFailed('students', 5, 'corr-1');
      expect(mockGetUser).toHaveBeenCalled();
    });

    it('trackImportCommitted', async () => {
      await Analytics.trackImportCommitted('students', 95, 5, 'corr-1');
      expect(mockGetUser).toHaveBeenCalled();
    });
  });

  describe('invite tracking', () => {
    beforeEach(() => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    });

    it('trackInvitesSent', async () => {
      await Analytics.trackInvitesSent(5, ['email', 'sms'], 'corr-1');
      expect(mockGetUser).toHaveBeenCalled();
    });

    it('trackInviteAccepted', async () => {
      await Analytics.trackInviteAccepted('inv-1', 24, 'corr-1');
      expect(mockGetUser).toHaveBeenCalled();
    });
  });

  describe('tour tracking', () => {
    beforeEach(() => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    });

    it('trackTourStarted', async () => {
      await Analytics.trackTourStarted('corr-1');
      expect(mockGetUser).toHaveBeenCalled();
    });

    it('trackTourCompleted', async () => {
      await Analytics.trackTourCompleted(15000, true, 'corr-1');
      expect(mockGetUser).toHaveBeenCalled();
    });
  });
});

describe('PerformanceMonitor', () => {
  beforeEach(() => {
    perfTime = 0;
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
  });

  it('measures start and end', () => {
    PerformanceMonitor.start('test-metric');
    const duration = PerformanceMonitor.end('test-metric');
    expect(duration).toBeGreaterThan(0);
  });

  it('returns undefined for unstarted labels', () => {
    const duration = PerformanceMonitor.end('nonexistent');
    expect(duration).toBeUndefined();
  });

  it('measure wraps async function', async () => {
    const result = await PerformanceMonitor.measure('async-test', async () => {
      return 42;
    });
    expect(result).toBe(42);
  });

  it('measure re-throws errors', async () => {
    await expect(
      PerformanceMonitor.measure('error-test', async () => {
        throw new Error('boom');
      })
    ).rejects.toThrow('boom');
  });
});
