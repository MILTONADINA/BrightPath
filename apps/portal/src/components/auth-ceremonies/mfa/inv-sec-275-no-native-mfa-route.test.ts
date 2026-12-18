/**
 * INV-SEC-275: the native `/auth/mfa/*` routes admit only the Bearer channel,
 * so the portal never sends a request there. Replace and remove are answered
 * locally with AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED (no request), which every
 * caller reads as "not available"; the portal's replacement ceremony is the
 * web-session route (see us-42-1-mfa-ceremony-via-bff.test.ts and
 * MFASettingsPage.test.tsx).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NATIVE_MFA_CHANNEL_REFUSED, webSessionMfa } from '@/lib/api/auth/web-session';
import { useProviderMfaCeremony } from '@/hooks/useProviderMfaCeremony';
import { MFA_MESSAGES } from './mfa-messages';
import { bffMfaTransport, MfaTransportError, sharedWebSessionMfaTransport } from './mfa-transport';

const FACTOR = '11111111-2222-4333-8444-555555555555';
const OTHER = '66666666-7777-4888-9999-aaaaaaaaaaaa';
const INTENT = '0f8fad5b-d9cb-469f-a165-70867728950e';

let fetchSpy: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchSpy = vi.fn(async () => new Response('{}', { status: 200 }));
  vi.stubGlobal('fetch', fetchSpy);
});
afterEach(() => vi.unstubAllGlobals());

describe('INV-SEC-275 the portal never calls the native MFA routes', () => {
  it.each([
    ['production replace', () => bffMfaTransport.replace(FACTOR, OTHER, INTENT)],
    ['production remove', () => bffMfaTransport.remove(FACTOR, INTENT)],
    ['shared replace', () => sharedWebSessionMfaTransport.replace(FACTOR, OTHER, INTENT)],
    ['shared remove', () => sharedWebSessionMfaTransport.remove(FACTOR, INTENT)],
  ] as const)('%s is refused locally with the channel code and sends nothing', async (_name, run) => {
    const caught = await run().then(
      () => null,
      (e: unknown) => e,
    );
    expect(caught).toBeInstanceOf(MfaTransportError);
    expect((caught as MfaTransportError).code).toBe(NATIVE_MFA_CHANNEL_REFUSED);
    expect((caught as MfaTransportError).responded).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('webSessionMfa.replace/remove reject with the code and send nothing', async () => {
    await expect(webSessionMfa.replace(FACTOR, OTHER)).rejects.toMatchObject({ code: NATIVE_MFA_CHANNEL_REFUSED });
    await expect(webSessionMfa.remove(FACTOR)).rejects.toMatchObject({ code: NATIVE_MFA_CHANNEL_REFUSED });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('the ceremony on the production transport reads replace and remove as "not available"', async () => {
    const { result } = renderHook(() => useProviderMfaCeremony({ isOnline: () => true }));
    for (const run of [() => result.current.replace(FACTOR, OTHER), () => result.current.remove(FACTOR)]) {
      let outcome: Awaited<ReturnType<typeof run>> | undefined;
      await act(async () => {
        outcome = await run();
      });
      expect(outcome).toMatchObject({ ok: false, error: { kind: 'disabled', keepIntent: false } });
      expect(result.current.error?.message).toBe(MFA_MESSAGES.errors.disabled);
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

// Class check: no portal source builds a request path on the native routes.
const SRC = join(__dirname, '..', '..', '..');
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== 'node_modules' && name !== '__tests__' && name !== 'tests') walk(p, out);
    } else if (/\.(ts|tsx)$/.test(p) && !/\.(test|spec)\.(ts|tsx)$/.test(p)) out.push(p);
  }
  return out;
}
const withoutComments = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

describe('INV-SEC-275 class check over apps/portal/src', () => {
  it('no non-test source names an /auth/mfa/ request path outside comments', () => {
    const native = /['"`]\/(?:api\/v1\/)?auth\/mfa\//;
    const offenders = walk(SRC)
      .filter((p) => native.test(withoutComments(readFileSync(p, 'utf8'))))
      .map((p) => relative(SRC, p));
    expect(offenders).toEqual([]);
  });
});
