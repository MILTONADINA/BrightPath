/**
 * Single source of truth for which social-login (OAuth) providers are actually
 * usable in this deployment.
 *
 * A provider only works if it is enabled in the Supabase project (Auth →
 * Providers) with real third-party OAuth credentials. Rendering a button for a
 * provider that Supabase has NOT enabled produces a hard "provider is not
 * enabled" failure — a broken-button UX. So the UI renders ONLY the providers
 * listed in the `VITE_OAUTH_PROVIDERS` env var (comma-separated), which the
 * owner sets to match what they configured in Supabase. Unset/empty → no social
 * buttons (email auth only), which is the honest default until providers exist.
 *
 * To enable e.g. Google + Microsoft: configure them in the Supabase dashboard,
 * then set `VITE_OAUTH_PROVIDERS=google,azure` and redeploy. See
 * docs/OWNER_OAUTH_SETUP.md.
 */
export type OAuthProvider = 'google' | 'azure' | 'facebook' | 'twitter';

const KNOWN: readonly OAuthProvider[] = [
  'google',
  'azure',
  'facebook',
  'twitter',
];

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
 * The providers this build should offer, parsed from `VITE_OAUTH_PROVIDERS`.
 * Unknown/misspelt names are ignored. Returns [] when nothing is configured.
 */
export function getEnabledOAuthProviders(): OAuthProvider[] {
  const raw = (import.meta.env.VITE_OAUTH_PROVIDERS as string | undefined) ?? '';
  const requested = raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return KNOWN.filter((p) => requested.includes(p));
}

/** True when at least one social provider is configured for this build. */
export function hasOAuthProviders(): boolean {
  return getEnabledOAuthProviders().length > 0;
}
