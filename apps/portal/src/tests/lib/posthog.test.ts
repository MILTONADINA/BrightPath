/**
 * Product analytics call surface is hard-disabled (LB-26 / OWNER-TELEMETRY-001,
 * Option A). Every export must be a silent no-op and must never reach a SDK.
 */
import { describe, it, expect } from 'vitest';
import * as posthogModule from '@/lib/posthog';

describe('lib/posthog (hard-disabled, OWNER-TELEMETRY-001)', () => {
  it('exports only no-op call sites and no SDK initialiser', () => {
    expect(Object.keys(posthogModule).sort()).toEqual(
      ['identify', 'reset', 'setTenant', 'trackEvent', 'trackPageView'],
    );
  });

  it('trackEvent, trackPageView, identify, setTenant and reset do not throw and return nothing', () => {
    expect(posthogModule.trackEvent('user_login', { method: 'password' })).toBeUndefined();
    expect(posthogModule.trackPageView('/dashboard')).toBeUndefined();
    expect(posthogModule.identify('user-1', { email: null })).toBeUndefined();
    expect(posthogModule.setTenant('tenant-1')).toBeUndefined();
    expect(posthogModule.reset()).toBeUndefined();
  });
});
