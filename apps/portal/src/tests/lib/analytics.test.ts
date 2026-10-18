/**
 * Tests for analytics.ts — AnalyticsService and PerformanceMonitor
 *
 * Mocks the canonical backend, privacy-filtered product analytics, and
 * sessionStorage.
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

const mockCaptureProductEvent = vi.fn();
vi.mock('@/lib/posthog', () => ({
  trackEvent: (...args: unknown[]) => mockCaptureProductEvent(...args),
}));

// Mock backendApi
const mockPost = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

// Must import after mocks
import { Analytics, PerformanceMonitor } from '@/lib/analytics';

describe('AnalyticsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    perfTime = 0;
    delete sessionStore['analytics_session_id'];
  });

  describe('trackEvent', () => {
    it('captures a non-authoritative product event without a provider-auth probe', async () => {
      await Analytics.trackEvent('page.viewed', { page: '/home' });

      expect(mockPost).not.toHaveBeenCalled();
      expect(mockCaptureProductEvent).toHaveBeenCalledWith(
        'page.viewed',
        expect.objectContaining({ page: '/home' }),
      );
    });

    it('tracks onboarding events via backend API', async () => {
      mockPost.mockResolvedValueOnce({ data: {} });

      await Analytics.trackEvent('onboarding.step.completed', { step: 'school_info' });

      expect(mockPost).toHaveBeenCalledWith('/organization/onboarding-event', expect.objectContaining({
        eventType: 'step_completed',
        stepName: 'school_info',
      }));
    });

    it('maps onboarding.started to step_started event type', async () => {
      mockPost.mockResolvedValueOnce({ data: {} });

      await Analytics.trackEvent('onboarding.started', { step: 'begin' });

      expect(mockPost).toHaveBeenCalledWith('/organization/onboarding-event', expect.objectContaining({
        eventType: 'step_started',
      }));
    });

    it('maps onboarding.skipped to step_abandoned event type', async () => {
      mockPost.mockResolvedValueOnce({ data: {} });

      await Analytics.trackEvent('onboarding.step.skipped', { step: 'optional_step' });

      expect(mockPost).toHaveBeenCalledWith('/organization/onboarding-event', expect.objectContaining({
        eventType: 'step_abandoned',
      }));
    });

    it('binds correlation, tenant, and the stable analytics session', async () => {
      await Analytics.trackEvent(
        'page.viewed',
        { page: '/dashboard' },
        { correlationId: 'corr-1', tenantId: 'tenant-1' },
      );

      expect(mockCaptureProductEvent).toHaveBeenCalledWith(
        'page.viewed',
        expect.objectContaining({
          page: '/dashboard',
          session_id: expect.any(String),
          correlation_id: 'corr-1',
          tenant_id: 'tenant-1',
        }),
      );
    });

    it('does not throw when optional product analytics fails', async () => {
      mockCaptureProductEvent.mockImplementationOnce(() => {
        throw new Error('Analytics unavailable');
      });
      await expect(
        Analytics.trackEvent('page.viewed', {})
      ).resolves.toBeUndefined();
    });
  });

  describe('trackError', () => {
    it('tracks error events with error message', async () => {
      await Analytics.trackError(new Error('Test error'), { context: 'test' });

      expect(mockCaptureProductEvent).toHaveBeenCalledWith(
        'system.error',
        expect.objectContaining({ message: 'Test error', context: 'test' }),
      );
    });

    it('handles string errors', async () => {
      await Analytics.trackError('string error', {}, 'warning');

      expect(mockCaptureProductEvent).toHaveBeenCalledWith(
        'system.error',
        expect.objectContaining({ message: 'string error', severity: 'warning' }),
      );
    });
  });

  describe('onboarding tracking methods', () => {
    beforeEach(() => {
      mockPost.mockResolvedValue({ data: {} });
    });

    it('trackOnboardingStarted sends correct event', async () => {
      await Analytics.trackOnboardingStarted('school_admin', 'corr-1', 'signup');
      expect(mockPost).toHaveBeenCalled();
    });

    it('trackOnboardingStepViewed sends correct event', async () => {
      await Analytics.trackOnboardingStepViewed('school_info', 2, 'corr-1');
      expect(mockPost).toHaveBeenCalled();
    });

    it('trackOnboardingStepCompleted sends correct event', async () => {
      await Analytics.trackOnboardingStepCompleted('school_info', 5000, 0, 'corr-1');
      expect(mockPost).toHaveBeenCalled();
    });

    it('trackOnboardingStepSkipped sends correct event', async () => {
      await Analytics.trackOnboardingStepSkipped('optional_step', 'not needed', 'corr-1');
      expect(mockPost).toHaveBeenCalled();
    });

    it('trackOnboardingCompleted sends correct event', async () => {
      await Analytics.trackOnboardingCompleted(30000, 1, 'corr-1');
      expect(mockPost).toHaveBeenCalled();
    });

    it('trackOnboardingResumed sends correct event', async () => {
      await Analytics.trackOnboardingResumed('step3', 2.5, 'corr-1');
      expect(mockPost).toHaveBeenCalled();
    });
  });

  describe('integration test tracking', () => {
    beforeEach(() => {
      mockPost.mockResolvedValue({ data: {} });
    });

    it('trackIntegrationTestStarted', async () => {
      await Analytics.trackIntegrationTestStarted('mpesa', 'corr-1');
      expect(mockPost).toHaveBeenCalled();
    });

    it('trackIntegrationTestSucceeded', async () => {
      await Analytics.trackIntegrationTestSucceeded('mpesa', 1500, 'corr-1');
      expect(mockPost).toHaveBeenCalled();
    });

    it('trackIntegrationTestFailed', async () => {
      await Analytics.trackIntegrationTestFailed('mpesa', 'TIMEOUT', 'Connection timed out', 'corr-1');
      expect(mockPost).toHaveBeenCalled();
    });
  });

  describe('import tracking', () => {
    beforeEach(() => {
      mockPost.mockResolvedValue({ data: {} });
    });

    it('trackImportValidationStarted', async () => {
      await Analytics.trackImportValidationStarted('students', 'corr-1');
      expect(mockPost).toHaveBeenCalled();
    });

    it('trackImportValidationSucceeded', async () => {
      await Analytics.trackImportValidationSucceeded('students', 100, 'corr-1');
      expect(mockPost).toHaveBeenCalled();
    });

    it('trackImportValidationFailed', async () => {
      await Analytics.trackImportValidationFailed('students', 5, 'corr-1');
      expect(mockPost).toHaveBeenCalled();
    });

    it('trackImportCommitted', async () => {
      await Analytics.trackImportCommitted('students', 95, 5, 'corr-1');
      expect(mockPost).toHaveBeenCalled();
    });
  });

  describe('invite tracking', () => {
    beforeEach(() => {
      mockPost.mockResolvedValue({ data: {} });
    });

    it('trackInvitesSent', async () => {
      await Analytics.trackInvitesSent(5, ['email', 'sms'], 'corr-1');
      expect(mockPost).toHaveBeenCalled();
    });

    it('trackInviteAccepted', async () => {
      await Analytics.trackInviteAccepted('inv-1', 24, 'corr-1');
      expect(mockPost).toHaveBeenCalled();
    });
  });

  describe('tour tracking', () => {
    beforeEach(() => {
      mockPost.mockResolvedValue({ data: {} });
    });

    it('trackTourStarted', async () => {
      await Analytics.trackTourStarted('corr-1');
      expect(mockPost).toHaveBeenCalled();
    });

    it('trackTourCompleted', async () => {
      await Analytics.trackTourCompleted(15000, true, 'corr-1');
      expect(mockPost).toHaveBeenCalled();
    });
  });
});

describe('PerformanceMonitor', () => {
  beforeEach(() => {
    perfTime = 0;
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
