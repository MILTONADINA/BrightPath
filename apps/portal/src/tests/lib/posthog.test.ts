/**
 * Tests for PostHog analytics integration
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock posthog-js before importing posthog module
// Factory is self-contained — no closure over outer variables (vi.mock is hoisted)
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

import posthog from 'posthog-js';
import {
  initPostHog,
  identify,
  trackEvent,
  trackPageView,
  reset,
  setTenant,
  getPostHog,
} from '@/lib/posthog';

describe('PostHog integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('when not initialized (no API key)', () => {
    it('identify is a no-op', () => {
      identify('user-001', { role: 'teacher' });
      expect(posthog.identify).not.toHaveBeenCalled();
    });

    it('trackEvent is a no-op', () => {
      trackEvent('button_click', { page: 'dashboard' });
      expect(posthog.capture).not.toHaveBeenCalled();
    });

    it('trackPageView is a no-op', () => {
      trackPageView('/dashboard');
      expect(posthog.capture).not.toHaveBeenCalled();
    });

    it('reset is a no-op', () => {
      reset();
      expect(posthog.reset).not.toHaveBeenCalled();
    });

    it('setTenant is a no-op', () => {
      setTenant('tenant-001', { name: 'BrightPath Academy' });
      expect(posthog.group).not.toHaveBeenCalled();
    });

    it('getPostHog returns null', () => {
      expect(getPostHog()).toBeNull();
    });
  });

  describe('initPostHog', () => {
    it('does not initialize when called without a key (no-op)', () => {
      initPostHog();
      // VITE_POSTHOG_KEY is undefined in tests — so posthog.init should not be called
      expect(posthog.init).not.toHaveBeenCalled();
    });

    it('is safe to call multiple times without error', () => {
      expect(() => {
        initPostHog();
        initPostHog();
        initPostHog();
      }).not.toThrow();
    });
  });

  describe('getPostHog', () => {
    it('returns null when not initialized', () => {
      const ph = getPostHog();
      expect(ph).toBeNull();
    });
  });

  describe('trackEvent', () => {
    it('does not call capture when not initialized', () => {
      trackEvent('login', { method: 'email' });
      expect(posthog.capture).not.toHaveBeenCalled();
    });

    it('accepts string/number/boolean/null properties without error', () => {
      expect(() =>
        trackEvent('test_event', {
          stringProp: 'value',
          numberProp: 42,
          boolProp: true,
          nullProp: null,
        })
      ).not.toThrow();
    });

    it('accepts undefined properties', () => {
      expect(() => trackEvent('minimal_event')).not.toThrow();
    });
  });

  describe('trackPageView', () => {
    it('does not call capture when not initialized', () => {
      trackPageView('/students');
      expect(posthog.capture).not.toHaveBeenCalled();
    });

    it('accepts undefined path without error', () => {
      expect(() => trackPageView()).not.toThrow();
      expect(posthog.capture).not.toHaveBeenCalled();
    });

    it('accepts explicit path without error', () => {
      expect(() => trackPageView('/dashboard/reports')).not.toThrow();
    });
  });

  describe('identify', () => {
    it('does not call posthog.identify when not initialized', () => {
      identify('user-001');
      expect(posthog.identify).not.toHaveBeenCalled();
    });

    it('accepts traits with mixed types without error', () => {
      expect(() =>
        identify('user-123', {
          plan: 'pro',
          studentCount: 500,
          isActive: true,
          deletedAt: null,
        })
      ).not.toThrow();
    });

    it('accepts no traits without error', () => {
      expect(() => identify('user-001')).not.toThrow();
    });
  });

  describe('setTenant', () => {
    it('does not call posthog.group when not initialized', () => {
      setTenant('tenant-001');
      expect(posthog.group).not.toHaveBeenCalled();
    });

    it('accepts traits without error', () => {
      expect(() =>
        setTenant('tenant-001', { name: 'BrightPath Academy', country: 'KE' })
      ).not.toThrow();
    });

    it('accepts no traits without error', () => {
      expect(() => setTenant('tenant-001')).not.toThrow();
    });
  });

  describe('reset', () => {
    it('does not call posthog.reset when not initialized', () => {
      reset();
      expect(posthog.reset).not.toHaveBeenCalled();
    });

    it('does not throw when called before initialization', () => {
      expect(() => reset()).not.toThrow();
    });
  });
});
