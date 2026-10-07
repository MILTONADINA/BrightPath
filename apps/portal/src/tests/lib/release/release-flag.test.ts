/**
 * INV-AUTHZ-034 — profile-driven navigation is opt-in. Only the exact string
 * "true" enables it, so a typo or a partial rollout leaves today's behaviour.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  RELEASE_DISCOVERY_FLAG,
  isReleaseDiscoveryEnabled,
} from '@/lib/release/release-flag';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('isReleaseDiscoveryEnabled', () => {
  it('is enabled by exactly "true"', () => {
    expect(isReleaseDiscoveryEnabled('true')).toBe(true);
  });

  it.each([undefined, null, '', 'false', 'TRUE', 'True', '1', 'yes', 'on', ' true', 'true ', true, 1])(
    'is not enabled by %j',
    (value) => {
      expect(isReleaseDiscoveryEnabled(value)).toBe(false);
    },
  );

  it('reads the documented build variable and is off by default', () => {
    expect(RELEASE_DISCOVERY_FLAG).toBe('VITE_RELEASE_DISCOVERY');
    vi.stubEnv('VITE_RELEASE_DISCOVERY', undefined);
    expect(isReleaseDiscoveryEnabled()).toBe(false);
    vi.stubEnv('VITE_RELEASE_DISCOVERY', 'true');
    expect(isReleaseDiscoveryEnabled()).toBe(true);
    vi.stubEnv('VITE_RELEASE_DISCOVERY', 'false');
    expect(isReleaseDiscoveryEnabled()).toBe(false);
  });
});
