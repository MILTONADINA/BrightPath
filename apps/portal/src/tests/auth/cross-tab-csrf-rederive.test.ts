/**
 * ADR-005 decision 6 / feature 42 FR-008 (AC BP-BLUEPRINT-0121-R01-AC-001,
 * "a stale CSRF value ... is rejected"), PR #521 review thread: two tabs share
 * one `__Host-bp_session` cookie. When the other tab rotates the handle, this
 * tab's in-memory proof is bound to a dead handle and the BFF refuses its
 * next unsafe request with 403 FORBIDDEN. The portal session layer re-derives
 * the proof from GET /auth/web-session/status once; the refused write is not
 * replayed (no generated replay policy), but the tab recovers: its next write
 * carries the proof of the handle it now holds. The CSRF check is unchanged.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { ReplayReconcileRequiredError } from '@brightpath/shared/api';
import { __resetWebSessionForTests, currentCsrfToken, webSessionLogin } from '@/lib/api/auth/web-session';
import { resetBffSessionClientForTest } from '@/lib/web-session/bff-session-client';
import { clearCsrfProof } from '@/lib/web-session/csrf-proof';
import { backendApi } from '@/lib/api/backend-api-client';
import { answerBodyOf, isStatusUrl, statusBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';

vi.mock('@/lib/config', () => ({ getConfig: () => ({ api: { timeout: 1000 } }) }));
vi.mock('@/lib/web-session/local-private-state', () => ({ purgeLocalPrivateState: async () => undefined }));
const principal = {
  userId: '20000000-0000-4000-8000-000000000001',
  tenantId: '30000000-0000-4000-8000-000000000001', role: 'teacher',
  mustChangePassword: false, assurance: 'aal2' as const, mfaRequired: false,
};
const proof = (s: string) => s.repeat(43);
const json = (data: unknown) => new Response(JSON.stringify({ success: true, data }),
  { status: 200, headers: { 'Content-Type': 'application/json' } });
/** The proof bound to the handle the shared cookie holds right now. */
let serverProof: string;
let statusReads: number;
const originalAdapter = backendApi.defaults.adapter;

beforeEach(() => {
  __resetWebSessionForTests();
  resetBffSessionClientForTest();
  clearCsrfProof();
  serverProof = proof('a');
  statusReads = 0;
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.endsWith('/status')) statusReads += 1;
    // ADR-007 §7 (PR #839): sign-in answers only subject + CSRF; the principal comes from the status read.
    return json(isStatusUrl(url) ? statusBodyOf(principal, serverProof) : answerBodyOf(principal, serverProof));
  }));
});
afterEach(() => {
  backendApi.defaults.adapter = originalAdapter;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** BFF intake: an unsafe request whose proof is not the current handle's is a generic 403. */
function bffApi(forbiddenCode = 'FORBIDDEN') {
  const seen: InternalAxiosRequestConfig[] = [];
  backendApi.defaults.adapter = async (config) => {
    const headers = AxiosHeaders.from(config.headers);
    seen.push({ ...config, headers });
    const unsafe = !['get', 'head'].includes(config.method ?? 'get');
    const refused = unsafe && headers.get('X-BP-CSRF') !== serverProof;
    const response = { status: refused ? 403 : 200, statusText: 'fixture', config,
      headers: { 'content-type': 'application/json' },
      data: refused ? { success: false, error: { code: forbiddenCode } } : { success: true, data: {} } };
    if (refused) throw new AxiosError('refused', 'ERR_BAD_REQUEST', config, null, response);
    return response;
  };
  return seen;
}

describe('ADR-005 cross-tab CSRF rotation (portal session layer)', () => {
  it('FR-008 a write refused for a proof another tab rotated re-derives it once and is not blindly replayed', async () => {
    await webSessionLogin('staff@school.test', 'password');
    expect(currentCsrfToken()).toBe(proof('a'));
    serverProof = proof('c'); // the other tab refreshed: the shared cookie now holds a new handle
    const seen = bffApi();
    const before = statusReads;
    const error = await backendApi.post('/attendance', { a: 1 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ReplayReconcileRequiredError);
    expect(error).toMatchObject({ trigger: 'CSRF_REFRESH' });
    expect(seen).toHaveLength(1);
    expect(statusReads - before).toBe(1);
    expect(currentCsrfToken()).toBe(proof('c'));
    await expect(backendApi.post('/attendance', { a: 1 })).resolves.toMatchObject({ status: 200 });
    expect(seen[1].headers.get('X-BP-CSRF')).toBe(proof('c'));
  });

  it('FR-008 a 403 carrying a domain code is not treated as a stale proof', async () => {
    await webSessionLogin('staff@school.test', 'password');
    serverProof = proof('c');
    bffApi('RESEARCH.AUTHORITY.MISSING');
    const before = statusReads;
    await expect(backendApi.post('/attendance', {})).rejects.toMatchObject({ response: { status: 403 } });
    expect(statusReads).toBe(before);
    expect(currentCsrfToken()).toBe(proof('a'));
  });
});
