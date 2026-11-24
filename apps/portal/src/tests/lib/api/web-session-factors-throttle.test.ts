import { afterEach, describe, expect, it, vi } from 'vitest';
import { webSessionMfa } from '@/lib/api/auth/web-session';

const REF = '11111111-2222-4333-8444-555555555555';

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

/**
 * US-05.4: the sign-in step lists the caller's factors before it can offer the
 * code box. A short-window 429 on that read left the step on "Two-step sign-in
 * is unavailable right now" (list A run 071846, BP-GRANT-ISSUE-001). The read
 * is safe to repeat, so one 429 is retried after the server-stated wait; a
 * second 429 is still surfaced.
 */
describe('US-05.4 sign-in factor list under the short throttle', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('retries one 429 after Retry-After-short and returns the factors', async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(429, { code: 'THROTTLED' }, { 'Retry-After-short': '2' }))
      .mockResolvedValueOnce(json(200, { success: true, data: [{ factor_ref: REF }] }));
    vi.stubGlobal('fetch', fetchMock);

    const listed = webSessionMfa.factors();
    await vi.advanceTimersByTimeAsync(1999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(listed).resolves.toEqual([{ factor_id: REF, friendly_name: null, verified: true }]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('surfaces a second 429 instead of retrying again', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(json(429, { code: 'THROTTLED' })));
    vi.stubGlobal('fetch', fetchMock);

    const listed = webSessionMfa.factors();
    const settled = expect(listed).rejects.toMatchObject({ name: 'WebSessionError', status: 429 });
    await vi.advanceTimersByTimeAsync(5000);
    await settled;
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
