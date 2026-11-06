// INV-SEC-049 — the Pages same-origin /api proxy forwards credentials and CSRF
// signals unchanged, never forwards the portal Host, and fails closed.
// INV-SEC-050 — it strips client-supplied forwarding headers and vouches for one
// client address (CF-Connecting-IP) only.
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
        'X-BP-CSRF': 'csrf-value',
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
    expect(sent.get('x-bp-csrf')).toBe('csrf-value');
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

  it('passes the backend-issued session cookie through unchanged, host-only with no Domain attribute', async () => {
    const issued =
      '__Host-bp_session=opaque-handle; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=3600; Expires=Fri, 06 Nov 2026 13:00:00 GMT';
    const fetcher = vi.fn<typeof fetch>(
      async () => new Response('{}', { status: 200, headers: { 'Set-Cookie': issued } }),
    );
    const request = new Request(`${PORTAL}/api/v1/auth/session`, { method: 'POST', body: '{}' });
    const res = await proxyApiRequest(request, { BACKEND_ORIGIN: BACKEND }, fetcher);
    expect(res.headers.get('set-cookie')).toBe(issued);
    expect(res.headers.get('set-cookie')).not.toMatch(/;\s*domain=/i);
  });

  it('drops every client-supplied forwarding header and sends exactly one hop: the Cloudflare client IP', async () => {
    const fetcher = fakeFetch();
    // CF-Connecting-IP stands for the value Cloudflare sets on the edge-to-Function hop.
    const request = new Request(`${PORTAL}/api/v1/profile`, {
      method: 'GET',
      headers: {
        'CF-Connecting-IP': '198.51.100.20',
        'X-Forwarded-For': '6.6.6.6, 10.0.0.1',
        'X-Real-IP': '6.6.6.6',
        'X-Client-IP': '6.6.6.6',
        'True-Client-IP': '6.6.6.6',
        Forwarded: 'for=6.6.6.6',
        'X-Forwarded-Host': 'evil.example',
        'X-Forwarded-Proto': 'http',
      },
    });
    await proxyApiRequest(request, { BACKEND_ORIGIN: BACKEND }, fetcher);
    const sent = new Headers(fetcher.mock.calls[0][1]?.headers);
    expect(sent.get('x-forwarded-for')).toBe('198.51.100.20');
    expect(sent.get('x-real-ip')).toBeNull();
    expect(sent.get('x-client-ip')).toBeNull();
    expect(sent.get('true-client-ip')).toBeNull();
    expect(sent.get('forwarded')).toBeNull();
    expect(sent.get('cf-connecting-ip')).toBeNull();
    expect(sent.get('x-forwarded-host')).toBe('bright-path.example');
    expect(sent.get('x-forwarded-proto')).toBe('https');
  });

  it('sends no X-Forwarded-For when the edge address is absent or malformed', async () => {
    for (const edgeIp of [undefined, '', 'not-an-ip', '6.6.6.6, 10.0.0.1', '999.1.1.1']) {
      const fetcher = fakeFetch();
      const headers: Record<string, string> = { 'X-Forwarded-For': '6.6.6.6' };
      if (edgeIp !== undefined) headers['CF-Connecting-IP'] = edgeIp;
      await proxyApiRequest(new Request(`${PORTAL}/api/v1/x`, { headers }), { BACKEND_ORIGIN: BACKEND }, fetcher);
      const sent = new Headers(fetcher.mock.calls[0][1]?.headers);
      expect(sent.get('x-forwarded-for'), `edge ${String(edgeIp)}`).toBeNull();
    }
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

  it('INV-SEC-050: forwards X-Forwarded-For only for a well-formed CF-Connecting-IP', async () => {
    const cases: Array<[string, string | null]> = [
      ['203.0.113.7', '203.0.113.7'],
      ['2001:db8::1', '2001:db8::1'],
      ['::ffff:203.0.113.7', '::ffff:203.0.113.7'],
      [':::', null],
      ['999.1.1.1:5', null],
      ['203.0.113.7:443', null],
      ['2001:db8:::1', null],
      ['1:2:3:4:5:6:7:8:9', null],
      ['256.1.1.1', null],
      // Non-canonical IPv4: a leading zero is octal to inet_aton-style parsers.
      ['010.1.1.1', null],
      ['203.0.113.07', null],
      ['00.0.0.0', null],
      ['::ffff:010.1.1.1', null],
      ['0.0.0.0', '0.0.0.0'],
      ['255.255.255.255', '255.255.255.255'],
      ['10.0.0.1', '10.0.0.1'],
    ];
    for (const [value, expected] of cases) {
      const fetcher = fakeFetch();
      const request = new Request(`${PORTAL}/api/v1/x`, { headers: { 'CF-Connecting-IP': value } });
      await proxyApiRequest(request, { BACKEND_ORIGIN: BACKEND }, fetcher);
      const sent = new Headers(fetcher.mock.calls[0][1]?.headers);
      expect(sent.get('x-forwarded-for'), `CF-Connecting-IP ${value}`).toBe(expected);
    }
  });

  it('drops upstream Content-Encoding and Content-Length that describe the already-decoded body', async () => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      new Response('{"ok":true}', {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Content-Encoding': 'gzip',
          'Content-Length': '999',
          'Set-Cookie': SESSION_COOKIE,
        },
      }),
    );
    const res = await proxyApiRequest(new Request(`${PORTAL}/api/v1/x`), { BACKEND_ORIGIN: BACKEND }, fetcher);
    expect(res.headers.get('content-encoding')).toBeNull();
    expect(res.headers.get('content-length')).toBeNull();
    expect(res.headers.get('content-type')).toBe('application/json');
    expect(res.headers.get('set-cookie')).toBe(SESSION_COOKIE);
    expect(await res.text()).toBe('{"ok":true}');
  });

  it('answers 404 for a path outside /api without an upstream call', async () => {
    const fetcher = fakeFetch();
    const res = await proxyApiRequest(new Request(`${PORTAL}/apix/secret`), { BACKEND_ORIGIN: BACKEND }, fetcher);
    expect(res.status).toBe(404);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
