import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Feature 73 PRODUCT-D4-BPB-PROVIDER-CUSTODY anchor for BP-BLUEPRINT-0445-AC-001
 * (US-73.2, FR-005, INV-SEC-023).
 *
 * Repository-search gate over the portal source and, when present, the built
 * portal bundle: no provider authorization URL is constructed in the browser,
 * no `Authorization: Bearer` call reaches a provider business API, the
 * delegated-OAuth path never reads a provider token, and the connect control
 * follows only the redirect the backend issues.
 */

// This file lives at src/integrations/.
const SRC = join(__dirname, '..');
const DIST = join(SRC, '..', 'dist');

function walk(dir: string, accept: (p: string) => boolean, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== 'tests' && name !== 'node_modules' && name !== '__tests__') walk(p, accept, out);
    } else if (accept(p)) out.push(p);
  }
  return out;
}

const isSource = (p: string) => /\.(ts|tsx)$/.test(p) && !/\.(test|spec)\.(ts|tsx)$/.test(p);
const SOURCES = walk(SRC, isSource).map((p) => ({ rel: relative(SRC, p), text: readFileSync(p, 'utf8') }));
const BUNDLE = existsSync(DIST)
  ? walk(DIST, (p) => /\.js$/.test(p)).map((p) => ({ rel: relative(DIST, p), text: readFileSync(p, 'utf8') }))
  : [];

/** Provider authorization endpoints (Google, Microsoft identity platform, Zoom). */
const AUTHORIZE_URL =
  /(accounts\.google\.com\/o\/oauth2|oauth2\.googleapis\.com|login\.microsoftonline\.com\/[^'"`\s]*\/oauth2|zoom\.us\/oauth\/authorize)/;
/** Provider business APIs the prototypes used to call from the browser. */
const PROVIDER_API = /(classroom\.googleapis\.com|graph\.microsoft\.com|api\.zoom\.us)/;
/** Authorization-URL assembly signals: OAuth query parameters built client-side. */
const AUTH_PARAMS = /[?&](client_id|code_challenge|response_type)=|['"`](client_id|code_challenge|response_type)['"`]\s*[,:]/;

/** A Bearer Authorization header built in code (comments that mention Bearer do not match). */
const BEARER_HEADER = /(['"`]Bearer\s|Authorization['"`]?\s*:\s*['"`]?Bearer)/;

/** The delegated-OAuth portal path (feature 73 Declared paths + the settings view). */
const DELEGATED_PATH = (rel: string) =>
  (rel.startsWith('integrations/') && !rel.startsWith('integrations/supabase/')) ||
  rel.startsWith('pages/settings/integrations-settings/') ||
  rel === 'pages/settings/IntegrationsSettings.tsx' ||
  rel === 'lib/api/integrations.ts';

describe('feature 73 delegated OAuth portal boundary (BP-BLUEPRINT-0445-AC-001)', () => {
  it('delegated OAuth portal code builds no provider authorization URL and makes no Bearer provider call', () => {
    // The scan is meaningful only over a real tree that includes the new view.
    expect(SOURCES.length).toBeGreaterThan(100);
    const delegated = SOURCES.filter((f) => DELEGATED_PATH(f.rel));
    expect(delegated.map((f) => f.rel)).toEqual(
      expect.arrayContaining([
        'pages/settings/IntegrationsSettings.tsx',
        'pages/settings/integrations-settings/integrations-settings-api.ts',
      ]),
    );

    // 1. No provider authorization URL anywhere in portal source or bundle.
    const authorizeOffenders = [...SOURCES, ...BUNDLE].filter((f) => AUTHORIZE_URL.test(f.text));
    expect(authorizeOffenders.map((f) => f.rel)).toEqual([]);

    // 2. No browser call to a provider business API (Bearer or otherwise).
    const providerApiOffenders = [...SOURCES, ...BUNDLE].filter((f) => PROVIDER_API.test(f.text));
    expect(providerApiOffenders.map((f) => f.rel)).toEqual([]);

    // 3. The delegated path assembles no OAuth query and sends no Bearer header itself.
    expect(delegated.filter((f) => AUTH_PARAMS.test(f.text)).map((f) => f.rel)).toEqual([]);
    expect(delegated.filter((f) => BEARER_HEADER.test(f.text)).map((f) => f.rel)).toEqual([]);

    // 4. No provider token is read or returned to script on the delegated path.
    const tokenOffenders = delegated.filter((f) =>
      /\b(access_token|refresh_token|id_token|provider_token)\b/.test(f.text),
    );
    expect(tokenOffenders.map((f) => f.rel)).toEqual([]);

    // 5. Connect follows only the backend-issued redirect from the start route.
    const api = delegated.find((f) => f.rel === 'pages/settings/integrations-settings/integrations-settings-api.ts');
    expect(api!.text).toMatch(/\/integrations\/oauth\/\$\{provider\}\/start/);
    expect(api!.text).toMatch(/redirect_url/);
    expect(api!.text).toMatch(/from '@\/lib\/api\/backendApi'/);

    // 6. The delegated path never talks to Supabase directly.
    const supabaseOffenders = delegated.filter((f) =>
      /integrations\/supabase\/client|@supabase\/supabase-js|supabase\.(from|rpc|functions)/.test(f.text),
    );
    expect(supabaseOffenders.map((f) => f.rel)).toEqual([]);
  });
});
