import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browserStore } from '@/lib/auth/durable-auth-storage';
import { navigationSafeRefresh, readStatusAfterNavigation } from './navigation-refresh';

const response = (status: number) => new Response(null, { status });

describe('INV-SEC-250 navigation refresh scheduling never grants authority or replays refresh', () => {
  beforeEach(() => { sessionStorage.clear(); vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); sessionStorage.clear(); });

  it('retries only status while the original bounded hint survives navigation', async () => {
    browserStore.setItem('pendingRefresh', String(Date.now() + 500));
    const read = vi.fn().mockResolvedValueOnce(response(401)).mockResolvedValue(response(200));
    const result = readStatusAfterNavigation(read);
    await vi.advanceTimersByTimeAsync(100);
    expect((await result).status).toBe(200);
    expect(read).toHaveBeenCalledTimes(2);
    expect(browserStore.getItem('pendingRefresh')).toBeNull();
  });

  it.each(['', 'invalid', '0', '-1', 'Infinity', '9999999999999999'])('invalid/expired hint %s cannot delay a genuine denial', async (value) => {
    browserStore.setItem('pendingRefresh', value);
    const read = vi.fn(async () => response(401));
    expect((await readStatusAfterNavigation(read)).status).toBe(401);
    expect(read).toHaveBeenCalledTimes(1);
    expect(browserStore.getItem('pendingRefresh')).toBeNull();
  });

  // '9999999999999999' above is not a safe integer, so it never reaches the 30 s cap; these do.
  it.each([30_001, Number.MAX_SAFE_INTEGER])('a safe-integer hint beyond the 30 s cap (+%s ms) cannot delay a genuine denial', async (ahead) => {
    browserStore.setItem('pendingRefresh', String(Math.min(Date.now() + ahead, Number.MAX_SAFE_INTEGER)));
    const read = vi.fn(async () => response(401));
    expect((await readStatusAfterNavigation(read)).status).toBe(401);
    expect(read).toHaveBeenCalledTimes(1);
    expect(browserStore.getItem('pendingRefresh')).toBeNull();
  });

  it('a genuine denial with no hint is immediate', async () => {
    const read = vi.fn(async () => response(401));
    expect((await readStatusAfterNavigation(read)).status).toBe(401);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('a lost response cannot extend the deadline or cause a second rotation', async () => {
    browserStore.setItem('pendingRefresh', String(Date.now() + 250));
    const read = vi.fn(async () => response(401));
    const result = readStatusAfterNavigation(read);
    await vi.advanceTimersByTimeAsync(250);
    expect((await result).status).toBe(401);
    expect(read).toHaveBeenCalledTimes(4);
    expect(browserStore.getItem('pendingRefresh')).toBeNull();
  });

  it.each([403, 409, 429, 500, 503])('never retries a non-401 status %i as navigation recovery', async (status) => {
    browserStore.setItem('pendingRefresh', String(Date.now() + 500));
    const read = vi.fn(async () => response(status));
    expect((await readStatusAfterNavigation(read)).status).toBe(status);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('an answered or failed refresh removes its own hint and sends only once', async () => {
    const send = vi.fn(async () => {
      expect(Number(browserStore.getItem('pendingRefresh'))).toBeGreaterThan(Date.now());
      throw new Error('lost response');
    });
    await expect(navigationSafeRefresh(send)).rejects.toThrow('lost response');
    expect(send).toHaveBeenCalledTimes(1);
    expect(browserStore.getItem('pendingRefresh')).toBeNull();
  });

  it('a stale completion cannot remove a newer navigation hint', async () => {
    await navigationSafeRefresh(async () => {
      browserStore.setItem('pendingRefresh', String(Date.now() + 123));
      return response(200);
    });
    expect(browserStore.getItem('pendingRefresh')).toBe(String(Date.now() + 123));
  });
});
