import { describe, expect, it } from 'vitest';
import { createBffSessionClient } from '@/lib/bff/bff-session-client';
import { captureBrowserState } from './capture-browser-state';
import {
  emptyBrowserState,
  sessionCookieVisibleToScript,
  sweepBrowserStateForCanaries,
  type CredentialCanary,
} from '@/lib/security/credential-canary-sweep';

const CANARY_VALUE = 'canary-provider-credential-0001';
const canaries: CredentialCanary[] = [{ label: 'provider-credential', value: CANARY_VALUE }];

describe('FR-007 credential canary sweep of browser state', () => {
  it('FR-007 an empty browser state has zero findings', () => {
    expect(sweepBrowserStateForCanaries(emptyBrowserState(), canaries)).toEqual([]);
  });

  it('FR-007 finds a canary on every surface, by label and location, never by value', () => {
    const state = emptyBrowserState();
    state.localStorage = { session: `{"t":"${CANARY_VALUE}"}` };
    state.sessionStorage = { [CANARY_VALUE]: 'used-as-a-key' };
    state.cookies = `a=1; token=${CANARY_VALUE}`;
    state.indexedDb = [{ database: 'db', stores: { s: `[{"v":"${CANARY_VALUE}"}]` } }];
    state.cacheEntries = [{ cache: 'c', url: 'https://x/api', body: CANARY_VALUE }];
    state.serviceWorkerScripts = [`https://x/sw.js?k=${CANARY_VALUE}`];
    state.urls = [`https://x/page?token=${encodeURIComponent(CANARY_VALUE)}`];

    const findings = sweepBrowserStateForCanaries(state, canaries);
    expect(findings.map((f) => f.surface).sort()).toEqual([
      'cacheStorage',
      'cookies',
      'indexedDb',
      'localStorage',
      'serviceWorker',
      'sessionStorage',
      'url',
    ]);
    expect(findings.every((f) => f.canary === 'provider-credential')).toBe(true);
    // Locations may echo a storage key, but findings never carry the value text of a record.
    expect(JSON.stringify(findings.filter((f) => f.surface !== 'sessionStorage'))).not.toContain(CANARY_VALUE);
  });

  it('FR-007 matches the base64 spelling of a canary', () => {
    const state = emptyBrowserState();
    state.localStorage = { blob: btoa(CANARY_VALUE) };
    expect(sweepBrowserStateForCanaries(state, canaries)).toHaveLength(1);
  });

  it('FR-007 the HttpOnly session cookie must not be readable from document.cookie', () => {
    expect(sessionCookieVisibleToScript('theme=dark; other=1')).toBe(false);
    expect(sessionCookieVisibleToScript('x=1; __Host-bp_session=abc')).toBe(true);
  });

  it('US-51.2 a BFF sign-in leaves no canary in live browser state', async () => {
    localStorage.clear();
    sessionStorage.clear();
    const csrfCanary = 'z'.repeat(43);
    const client = createBffSessionClient((async () =>
      new Response(
        JSON.stringify({
          success: true,
          data: {
            principal: { userId: 'u', tenantId: null, role: 'teacher', mustChangePassword: false },
            csrfToken: csrfCanary,
          },
        }),
      )) as unknown as typeof fetch);
    await client.login('staff@example.test', CANARY_VALUE);

    const state = await captureBrowserState();
    const sweep = sweepBrowserStateForCanaries(state, [
      ...canaries,
      { label: 'csrf-value', value: csrfCanary },
    ]);
    expect(sweep).toEqual([]);
    expect(client.getCsrfToken()).toBe(csrfCanary);
  });
});
