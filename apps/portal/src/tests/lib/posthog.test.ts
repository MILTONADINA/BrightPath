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
  maskReplayText,
  POSTHOG_PRIVACY_CONFIG,
} from '@/lib/posthog';

describe('PostHog integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('privacy boundary', () => {
    it('masks every replay text node, including invitation, grade, and fee PII', () => {
      const renderedPii = [
        'Invitee Tagged Name invitee@example.test',
        'Tagged Grade A for Student 001',
        'Tagged Fee balance KES 12,345',
      ];
      expect(renderedPii).not.toHaveLength(0);
      const snapshotText = renderedPii.map(maskReplayText).join(' ');

      expect(POSTHOG_PRIVACY_CONFIG.mask_all_text).toBe(true);
      expect(POSTHOG_PRIVACY_CONFIG.session_recording.maskAllInputs).toBe(true);
      renderedPii.forEach((text) => expect(snapshotText).not.toContain(text));
      expect(snapshotText).toBe('[masked] [masked] [masked]');
    });

    it('strips query strings and fragments from every analytics URL', () => {
      expect(
        POSTHOG_PRIVACY_CONFIG.get_current_url(
          'https://portal.example.test/accept-invitation?token=TAGGED_INVITE_SECRET#fragment',
        ),
      ).toBe('https://portal.example.test/accept-invitation');
      expect(
        POSTHOG_PRIVACY_CONFIG.get_current_url(
          'https://portal.example.test/auth/callback?code=TAGGED_OAUTH_SECRET',
        ),
      ).toBe('https://portal.example.test/auth/callback');
    });

    it.each([
      '/accept-invitation?token=TAGGED_INVITE_SECRET',
      '/reset-password#access_token=TAGGED_RESET_SECRET',
      '/reset-password#token=TAGGED_RECOVERY_SECRET',
      '/set-password#token=TAGGED_SETUP_SECRET',
      '/auth/callback?code=TAGGED_OAUTH_SECRET',
    ])('drops automatic payloads on capability route %s', (url) => {
      const event = {
        uuid: 'event-1',
        event: '$autocapture',
        properties: { $current_url: `https://portal.example.test${url}` },
      } as never;
      expect(POSTHOG_PRIVACY_CONFIG.before_send(event)).toBeNull();
    });

    it('preserves ordinary analytics while redacting nested URL secrets', () => {
      const event = {
        uuid: 'event-ordinary',
        event: 'report_opened',
        properties: {
          $current_url: 'https://portal.example.test/reports?token=TAGGED_SECRET',
          $elements: [{ attr__href: '/fees?code=TAGGED_CODE' }],
          label: 'tagged-preserved-label',
        },
      } as never;
      const sanitized = POSTHOG_PRIVACY_CONFIG.before_send(event);

      expect(sanitized).not.toBeNull();
      expect(sanitized?.properties.$current_url).toBe('https://portal.example.test/reports');
      expect(sanitized?.properties.$elements).toEqual([
        { attr__href: `${window.location.origin}/fees` },
      ]);
      expect(sanitized?.properties.label).toBe('tagged-preserved-label');
      expect(JSON.stringify(sanitized)).not.toContain('TAGGED_SECRET');
      expect(JSON.stringify(sanitized)).not.toContain('TAGGED_CODE');
    });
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
