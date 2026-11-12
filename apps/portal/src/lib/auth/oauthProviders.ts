/**
 * Social-login (OAuth) provider metadata.
 *
 * Feature 42 FR-002 / OWNER-IDENTITY-001: browser OAuth is direct provider
 * Auth, which ADR-005 forbids for the portal, so no provider is offered in any
 * build (see getEnabledOAuthProviders). `VITE_OAUTH_PROVIDERS` is no longer
 * read.
 */
export type OAuthProvider = 'google' | 'azure' | 'facebook' | 'twitter';

export interface OAuthProviderMeta {
  /** Supabase provider id (the value passed to signInWithOAuth). */
  id: OAuthProvider;
  /** Human label shown on the button. */
  label: string;
}

export const OAUTH_PROVIDER_META: Record<OAuthProvider, OAuthProviderMeta> = {
  google: { id: 'google', label: 'Google' },
  azure: { id: 'azure', label: 'Microsoft' },
  facebook: { id: 'facebook', label: 'Facebook' },
  twitter: { id: 'twitter', label: 'X (Twitter)' },
};

/**
 * OWNER-IDENTITY-001 (feature 42 FR-002, Screen Requirements): OAuth, passkey,
 * magic-link and OTP sign-in are OFF for the portal. Browser OAuth would be
 * direct provider Auth, which ADR-005 forbids, so no build offers a provider
 * whatever `VITE_OAUTH_PROVIDERS` says. A future NestJS-mediated ceremony must
 * replace this function, not re-read the env.
 */
export function getEnabledOAuthProviders(): OAuthProvider[] {
  return [];
}

/** Always false while OWNER-IDENTITY-001 keeps OAuth off. */
export function hasOAuthProviders(): boolean {
  return getEnabledOAuthProviders().length > 0;
}

/** Thrown by every retained OAuth entry point. */
export class OAuthDisabledError extends Error {
  constructor() {
    super('Social sign-in is turned off for this portal.');
    this.name = 'OAuthDisabledError';
  }
}
