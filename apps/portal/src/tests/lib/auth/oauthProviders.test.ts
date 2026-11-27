import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  getEnabledOAuthProviders,
  hasOAuthProviders,
} from '@/lib/auth/oauthProviders';

describe('oauthProviders config', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('returns [] when VITE_OAUTH_PROVIDERS is unset (honest default)', () => {
    vi.stubEnv('VITE_OAUTH_PROVIDERS', '');
    expect(getEnabledOAuthProviders()).toEqual([]);
    expect(hasOAuthProviders()).toBe(false);
  });

  it('ignores a comma list: OAuth stays off in every build (OWNER-IDENTITY-001)', () => {
    vi.stubEnv('VITE_OAUTH_PROVIDERS', ' Google , azure ,nope, TWITTER ');
    expect(getEnabledOAuthProviders()).toEqual([]);
    expect(hasOAuthProviders()).toBe(false);
  });

  it('does not preserve provider order from the env because none are offered', () => {
    vi.stubEnv('VITE_OAUTH_PROVIDERS', 'twitter,google');
    expect(getEnabledOAuthProviders()).toEqual([]);
    expect(hasOAuthProviders()).toBe(false);
  });

  it('returns none even when all four names are configured', () => {
    vi.stubEnv('VITE_OAUTH_PROVIDERS', 'google,azure,facebook,twitter');
    expect(getEnabledOAuthProviders()).toEqual([]);
    expect(hasOAuthProviders()).toBe(false);
  });
});
