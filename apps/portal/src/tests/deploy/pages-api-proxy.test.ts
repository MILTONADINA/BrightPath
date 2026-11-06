// INV-SEC-049 — the Pages same-origin /api proxy forwards credentials and CSRF
// signals unchanged, never forwards the portal Host, and fails closed.
// The Pages Function lives outside src/ (tsconfig.app includes only src), so the
// wiring is asserted on its source instead of by importing it.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { proxyApiRequest } from '../../lib/bff/api-proxy';

const PORTAL = 'https://bright-path.example';
const BACKEND = 'https://backend.example';
const SESSION_COOKIE = '__Host-bp_session=opaque-handle; Path=/; Secure; HttpOnly; SameSite=Strict';

function upstreamReply(): Response {
  return new Response('{"ok":true}', {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'Set-Cookie': SESSION_COOKIE },
  });
}

function fakeFetch() {
  return vi.fn<typeof fetch>(async () => upstreamReply());
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('INV-SEC-049 Pages /api BFF proxy', () => {
  it('forwards path and query intact to the backend origin', async () => {
    const fetcher = fakeFetch();
    const request = new Request(`${PORTAL}/api/v1/auth/session?tenant=t1`, { method: 'GET' });
    await proxyApiRequest(request, { BACKEND_ORIGIN: BACKEND }, fetcher);
    expect(String(fetcher.mock.calls[0][0])).toBe(`${BACKEND}/api/v1/auth/session?tenant=t1`);
  });

  it('keeps Cookie, Origin, Fetch Metadata and CSRF header unchanged and drops the portal Host', async () => {
    const fetcher = fakeFetch();
    const request = new Request(`${PORTAL}/api/v1/profile`, {
      method: 'POST',
      headers: {
        Host: 'bright-path.example',
        Cookie: '__Host-bp_session=opaque-handle',
        Origin: PORTAL,
        'Sec-Fetch-Site': 'same-origin',
        'Sec-Fetch-Mode': 'cors',
        'X-CSRF-Token': 'csrf-value',
        'Content-Type': 'application/json',
      },
      body: '{"name":"x"}',
    });
    await proxyApiRequest(request, { BACKEND_ORIGIN: BACKEND }, fetcher);
    const init = fetcher.mock.calls[0][1];
    const sent = new Headers(init?.headers);
    expect(sent.get('cookie')).toBe('__Host-bp_session=opaque-handle');
    expect(sent.get('origin')).toBe(PORTAL);
    expect(sent.get('sec-fetch-site')).toBe('same-origin');
    expect(sent.get('x-csrf-token')).toBe('csrf-value');
    expect(sent.get('host')).toBeNull();
    expect(sent.get('x-forwarded-host')).toBe('bright-path.example');
    expect(sent.get('x-forwarded-proto')).toBe('https');
    expect(init?.redirect).toBe('manual');
    expect(init?.method).toBe('POST');
  });

  it('returns the backend Set-Cookie to the browser unchanged', async () => {
    const fetcher = fakeFetch();
    const request = new Request(`${PORTAL}/api/v1/auth/login`, { method: 'POST', body: '{}' });
    const res = await proxyApiRequest(request, { BACKEND_ORIGIN: BACKEND }, fetcher);
    expect(res.status).toBe(200);
    expect(res.headers.get('set-cookie')).toBe(SESSION_COOKIE);
  });

  it('wires the Pages onRequest handler to the same proxy', () => {
    const source = readFileSync(
      path.resolve(__dirname, '../../../functions/api/[[path]].ts'),
      'utf8',
    );
    expect(source).toContain("from '../../src/lib/bff/api-proxy'");
    expect(source).toContain('proxyApiRequest(context.request, context.env)');
  });

  it('fails closed with 503 and no upstream call when BACKEND_ORIGIN is missing or unsafe', async () => {
    for (const bad of [undefined, '', 'http://backend.example', 'https://backend.example/prefix', 'not a url']) {
      const fetcher = fakeFetch();
      const res = await proxyApiRequest(new Request(`${PORTAL}/api/v1/x`), { BACKEND_ORIGIN: bad }, fetcher);
      expect(res.status, `origin ${String(bad)}`).toBe(503);
      expect(fetcher).not.toHaveBeenCalled();
    }
  });

  it('allows plain http only for loopback local development', async () => {
    const fetcher = fakeFetch();
    const res = await proxyApiRequest(new Request(`${PORTAL}/api/v1/x`), { BACKEND_ORIGIN: 'http://127.0.0.1:3000' }, fetcher);
    expect(res.status).toBe(200);
    expect(String(fetcher.mock.calls[0][0])).toBe('http://127.0.0.1:3000/api/v1/x');
  });

  it('answers 404 for a path outside /api without an upstream call', async () => {
    const fetcher = fakeFetch();
    const res = await proxyApiRequest(new Request(`${PORTAL}/apix/secret`), { BACKEND_ORIGIN: BACKEND }, fetcher);
    expect(res.status).toBe(404);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
