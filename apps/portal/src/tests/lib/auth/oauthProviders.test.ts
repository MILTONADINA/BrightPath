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

  it('parses a comma list, trims, lowercases, ignores unknowns', () => {
    vi.stubEnv('VITE_OAUTH_PROVIDERS', ' Google , azure ,nope, TWITTER ');
    expect(getEnabledOAuthProviders()).toEqual(['google', 'azure', 'twitter']);
    expect(hasOAuthProviders()).toBe(true);
  });

  it('preserves the known provider order regardless of input order', () => {
    vi.stubEnv('VITE_OAUTH_PROVIDERS', 'twitter,google');
    expect(getEnabledOAuthProviders()).toEqual(['google', 'twitter']);
  });

  it('returns all four when all are configured', () => {
    vi.stubEnv('VITE_OAUTH_PROVIDERS', 'google,azure,facebook,twitter');
    expect(getEnabledOAuthProviders()).toHaveLength(4);
  });
});
