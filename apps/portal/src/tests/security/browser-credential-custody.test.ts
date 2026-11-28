/**
 * Feature 51 BP-BLUEPRINT-0381-BFF-001 FR-004 / FR-007, browser half: the portal
 * holds no provider token in browser storage or service-worker caches and makes
 * no direct Supabase business call. The service-worker cache layer is anchored
 * separately by no-api-service-worker-cache.test.ts (INV-SEC-047).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { purgeLegacyBrowserSession } from '@/lib/bff/legacy-session-purge';
import { createMemoryAuthStorage } from '@/lib/bff/memory-auth-storage';
import { createDisabledProviderClient } from '@/lib/auth/provider-sdk-disabled';

const srcRoot = path.resolve(__dirname, '../..');
const rel = (f: string) => path.relative(srcRoot, f).split(path.sep).join('/');
const isTest = (f: string) => /\.(test|spec)\.[jt]sx?$/.test(f) || f.startsWith('tests/');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}
const appFiles = walk(srcRoot)
  .filter((f) => /\.(ts|tsx)$/.test(f) && !isTest(rel(f)))
  .map((f) => ({ file: rel(f), code: stripComments(readFileSync(f, 'utf8')) }));

/**
 * Ratcheted allowlists. The generated `integrations/supabase/client.ts` is the
 * documented transitional non-conformance (persistSession: true); it must stay
 * unimported. Entries may only be removed, never added.
 */
const GENERATED_PROVIDER_CLIENT = 'integrations/supabase/client.ts';
const PERSISTED_SESSION_ALLOWLIST = [GENERATED_PROVIDER_CLIENT];
const TOKEN_STORAGE_ALLOWLIST = [
  // Support-elevation token for platform staff impersonation, not a provider
  // session token; transitional until moved server-side. The writer
  // (storeSupportElevation) moved verbatim out of the banner component module.
  'components/platform/SupportElevationBanner.helpers.ts',
];

describe('BP-BLUEPRINT-0381-BFF-001 FR-004 no direct Supabase business call from the browser', () => {
  it('BP-BLUEPRINT-0381-BFF-001 FR-004 no portal source calls supabase from/rpc/functions/storage/channel', () => {
    const call = /\bsupabase\s*(?:\??\.)\s*(from|rpc|functions|storage|channel|realtime)\b/;
    expect(appFiles.filter((f) => call.test(f.code)).map((f) => f.file)).toEqual([]);
  });

  it('BP-BLUEPRINT-0381-BFF-001 FR-004 only the allowlisted generated file persists a provider session or constructs a provider client', () => {
    const persists = /persistSession\s*:\s*true|\bcreateClient\s*\(/;
    expect(
      appFiles
        .filter((f) => persists.test(f.code) && f.file !== 'integrations/supabase/types.ts')
        .map((f) => f.file)
        .sort(),
    ).toEqual(PERSISTED_SESSION_ALLOWLIST);
  });

  it('BP-BLUEPRINT-0381-BFF-001 FR-004 nothing but the generated file imports the persisting provider client', () => {
    const importers = appFiles
      .filter((f) => /integrations\/supabase\/client['"]/.test(f.code))
      .map((f) => f.file);
    expect(importers).toEqual([]);
  });

  it('BP-BLUEPRINT-0381-BFF-001 FR-004 the live provider stand-in throws on every business surface and the auth options persist nothing', async () => {
    // The global test setup mocks this module; load the real one.
    const { browserAuthOptions } = await vi.importActual<typeof import('@/lib/auth/supabase-client')>('@/lib/auth/supabase-client');
    const client = createDisabledProviderClient<Record<string, unknown>>();
    for (const member of ['from', 'rpc', 'functions', 'storage', 'channel', 'auth'])
      expect(() => client[member]).toThrow('Provider SDK is disabled');
    const options = browserAuthOptions();
    expect(options.persistSession).toBe(false);
    expect(options.autoRefreshToken).toBe(false);
    expect(options.detectSessionInUrl).toBe(false);
    options.storage.setItem('k', 'v');
    expect(options.storage.getItem('k')).toBeNull();
  });
});

describe('BP-BLUEPRINT-0381-BFF-001 FR-007 no session or provider token in browser storage or caches', () => {
  it('BP-BLUEPRINT-0381-BFF-001 FR-007 no portal source writes a provider or session token key to local/session storage or Cache Storage', () => {
    const tokenKey =
      /(?:localStorage|sessionStorage)\.setItem\(\s*[`'"][^`'"]*(?:sb-|access_token|refresh_token|provider_token|bp_session|supabase\.auth)/;
    const cacheWrite = /\bcaches\s*\.\s*open\b|\bcache\s*\.\s*(?:put|add|addAll)\s*\(/;
    const offenders = appFiles
      .filter(
        (f) =>
          (tokenKey.test(f.code) || cacheWrite.test(f.code)) &&
          !PERSISTED_SESSION_ALLOWLIST.includes(f.file),
      )
      .map((f) => f.file);
    expect(offenders).toEqual([]);
  });

  it('BP-BLUEPRINT-0381-BFF-001 FR-007 the token-bearing storage writers are exactly the ratcheted allowlist', () => {
    const tokenWrite = /(?:localStorage|sessionStorage)\.setItem\([^)]*[Tt]oken/;
    expect(
      appFiles
        .filter((f) => tokenWrite.test(f.code) && f.file !== GENERATED_PROVIDER_CLIENT)
        .map((f) => f.file),
    ).toEqual(TOKEN_STORAGE_ALLOWLIST);
  });

  it('BP-BLUEPRINT-0381-BFF-001 FR-007 seeded provider-session canaries are purged from local and session storage', () => {
    const seed = (): Storage => {
      const store = new Map<string, string>();
      return {
        get length() {
          return store.size;
        },
        key: (i: number) => [...store.keys()][i] ?? null,
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
        clear: () => store.clear(),
      };
    };
    const local = seed();
    const session = seed();
    local.setItem('sb-proj-auth-token', 'canary-provider-token');
    session.setItem('supabase.auth.token', 'canary-provider-token');
    session.setItem('impersonation_token', 'canary-provider-token');
    local.setItem('theme', 'dark');
    expect(purgeLegacyBrowserSession({ local, session })).toBe(3);
    expect(local.length + session.length).toBe(1);
    expect(local.getItem('theme')).toBe('dark');
  });

  it('BP-BLUEPRINT-0381-BFF-001 FR-007 the BFF memory auth storage never writes through to browser storage', () => {
    const before = [localStorage.length, sessionStorage.length];
    const memory = createMemoryAuthStorage();
    memory.setItem('sb-proj-auth-token', 'canary-provider-token');
    expect(memory.getItem('sb-proj-auth-token')).toBe('canary-provider-token');
    expect([localStorage.length, sessionStorage.length]).toEqual(before);
    expect(localStorage.getItem('sb-proj-auth-token')).toBeNull();
  });
});
