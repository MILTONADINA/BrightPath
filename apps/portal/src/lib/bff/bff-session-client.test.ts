import { describe, expect, it, vi } from 'vitest';
import {
  BFF_SESSION_BASE_PATH,
  BffSessionError,
  createBffSessionClient,
} from './bff-session-client';

const CSRF_VALUE = 'c'.repeat(43);
const status = {
  principal: { userId: 'u-1', tenantId: 't-1', role: 'teacher', mustChangePassword: false },
  csrfToken: CSRF_VALUE,
};

const json = (body: unknown, init: ResponseInit = { status: 200 }) =>
  new Response(JSON.stringify(body), init);

describe('FR-004 BFF session client', () => {
  it('FR-004 logs in same-origin with no Authorization header and keeps the CSRF value in memory only', async () => {
    const fetcher = vi.fn(async () => json({ success: true, data: status }));
    const client = createBffSessionClient(fetcher as unknown as typeof fetch);
    const before = { local: localStorage.length, session: sessionStorage.length };

    await client.login('staff@example.test', 'a-password');

    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${BFF_SESSION_BASE_PATH}/login`);
    expect(init.credentials).toBe('same-origin');
    expect(init.method).toBe('POST');
    expect(Object.keys(init.headers as object).map((h) => h.toLowerCase())).not.toContain('authorization');
    expect(client.getCsrfToken()).toBe(CSRF_VALUE);
    expect(client.getPrincipal()?.userId).toBe('u-1');
    // Nothing script-readable was written.
    expect({ local: localStorage.length, session: sessionStorage.length }).toEqual(before);
    expect(JSON.stringify({ ...localStorage })).not.toContain(CSRF_VALUE);
  });

  it('FR-005 unsafe session calls carry the held CSRF value; the first login has none', async () => {
    const fetcher = vi.fn(async () => json(status));
    const client = createBffSessionClient(fetcher as unknown as typeof fetch);
    await client.login('staff@example.test', 'a-password');
    await client.refresh();
    const loginHeaders = (fetcher.mock.calls[0] as unknown as [string, RequestInit])[1].headers as Record<string, string>;
    const refreshHeaders = (fetcher.mock.calls[1] as unknown as [string, RequestInit])[1].headers as Record<string, string>;
    expect(loginHeaders['x-bp-csrf']).toBeUndefined();
    expect(refreshHeaders['x-bp-csrf']).toBe(CSRF_VALUE);
  });

  it('FR-004 maps failures to coarse codes that never name the failing signal', async () => {
    const codeFor = async (httpStatus: number) => {
      const client = createBffSessionClient((async () => json({}, { status: httpStatus })) as unknown as typeof fetch);
      try {
        await client.loadStatus();
      } catch (error) {
        return (error as BffSessionError).code;
      }
      return 'none';
    };
    expect(await codeFor(401)).toBe('SESSION_ENDED');
    expect(await codeFor(403)).toBe('REQUEST_NOT_VERIFIED');
    expect(await codeFor(429)).toBe('RATE_LIMITED');
    expect(await codeFor(503)).toBe('UNAVAILABLE');
    expect(await codeFor(400)).toBe('REJECTED');
  });

  it('FR-004 a network failure is UNAVAILABLE and a malformed success body is rejected', async () => {
    const down = createBffSessionClient((async () => {
      throw new TypeError('network');
    }) as unknown as typeof fetch);
    await expect(down.loadStatus()).rejects.toMatchObject({ code: 'UNAVAILABLE' });
    const malformed = createBffSessionClient((async () => json({ hello: 1 })) as unknown as typeof fetch);
    await expect(malformed.loadStatus()).rejects.toMatchObject({ code: 'REJECTED' });
  });

  it('FR-004 refresh reports an ended session as false and drops local state', async () => {
    let call = 0;
    const client = createBffSessionClient((async () =>
      call++ === 0 ? json(status) : json({}, { status: 401 })) as unknown as typeof fetch);
    await client.loadStatus();
    expect(await client.refresh()).toBe(false);
    expect(client.getCsrfToken()).toBeNull();
    expect(client.getPrincipal()).toBeNull();
  });

  it('FR-004 logout drops local state even when the server call fails', async () => {
    let call = 0;
    const client = createBffSessionClient((async () =>
      call++ === 0 ? json(status) : json({}, { status: 503 })) as unknown as typeof fetch);
    await client.loadStatus();
    await expect(client.logout()).rejects.toMatchObject({ code: 'UNAVAILABLE' });
    expect(client.getCsrfToken()).toBeNull();
  });
});
