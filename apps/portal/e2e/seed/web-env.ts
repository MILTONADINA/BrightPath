import { assertLocalHost, type LocalEnv } from './local-env';

/**
 * Environment of the portal dev server started by playwright.roles.config.ts.
 *
 * The browser sends the generated credentials and tokens to every base URL it
 * is configured with, so each one is pinned here to the local stack. An
 * ambient VITE_API_URL / VITE_API_BASE_URL (e.g. from a shell profile) must not
 * leak through to a hosted backend.
 */
export function portalServerEnv(local: LocalEnv): Record<string, string> {
  assertLocalHost('Backend', local.backendUrl);
  assertLocalHost('Auth API', local.apiUrl);
  return {
    VITE_SUPABASE_URL: local.apiUrl,
    VITE_SUPABASE_PUBLISHABLE_KEY: local.publishableKey,
    VITE_SUPABASE_PROJECT_ID: 'local',
    // The portal's health hook appends /health to this, and production values already carry the /api/v1 prefix.
    VITE_API_URL: `${local.backendUrl}/api/v1`,
    VITE_API_BASE_URL: local.backendUrl,
    // Vite dev proxy target for /api (vite.config.ts), so UI journeys hit the seeded backend.
    BRIGHTPATH_DEV_API_PROXY_TARGET: local.backendUrl,
    VITE_ENV: 'test',
  };
}
