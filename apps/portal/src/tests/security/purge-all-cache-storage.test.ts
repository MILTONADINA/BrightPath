/**
 * FR-018 (BP-SESSION-REVOKE-001) / INV-SEC-047 clause 4: the revocation purge
 * deletes every Cache Storage entry by name, never reads a cache, never throws
 * and never waits forever.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LEGACY_SW_STEP_TIMEOUT_MS, purgeAllCacheStorage } from '@/lib/legacy-sw-cache-purge';

function store(names: string[]) {
  const live = new Set(names);
  return {
    live,
    keys: vi.fn(async () => [...live]),
    delete: vi.fn(async (name: string) => live.delete(name)),
  };
}

describe('FR-018 purgeAllCacheStorage', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('FR-018 deletes every cache, known or unknown, and reports exactly the names deleted', async () => {
    const s = store(['workbox-runtime', 'api-responses', 'brightpath-v1']);
    const deleted = await purgeAllCacheStorage(s);
    expect([...deleted].sort()).toEqual(['api-responses', 'brightpath-v1', 'workbox-runtime']);
    expect(s.live.size).toBe(0);
    expect(s.delete).toHaveBeenCalledTimes(3);
  });

  it('FR-018 does not report a cache whose delete() returned false', async () => {
    const s = store(['a', 'b']);
    s.delete.mockImplementation(async (name: string) => name === 'a' && s.live.delete(name));
    expect(await purgeAllCacheStorage(s)).toEqual(['a']);
  });

  it('FR-018 null Cache Storage deletes nothing and resolves', async () => {
    expect(await purgeAllCacheStorage(null)).toEqual([]);
  });

  it('FR-018 a throwing keys() or delete() never escapes', async () => {
    const throwing = { keys: vi.fn(() => { throw new Error('SecurityError'); }), delete: vi.fn() };
    expect(await purgeAllCacheStorage(throwing)).toEqual([]);
    expect(throwing.delete).not.toHaveBeenCalled();

    const s = store(['a', 'b']);
    s.delete.mockImplementation(async (name: string) => {
      if (name === 'a') throw new Error('boom');
      return s.live.delete(name);
    });
    expect(await purgeAllCacheStorage(s)).toEqual(['b']);
  });

  it('FR-018 a hung keys() is abandoned after the step timeout', async () => {
    vi.useFakeTimers();
    const hung = { keys: vi.fn(() => new Promise<string[]>(() => undefined)), delete: vi.fn() };
    const result = purgeAllCacheStorage(hung);
    await vi.advanceTimersByTimeAsync(LEGACY_SW_STEP_TIMEOUT_MS + 1);
    await expect(result).resolves.toEqual([]);
    expect(hung.delete).not.toHaveBeenCalled();
  });

  it('FR-018 a hung delete() does not block the other deletions', async () => {
    vi.useFakeTimers();
    const s = store(['stuck', 'ok']);
    s.delete.mockImplementation((name: string) =>
      name === 'stuck' ? new Promise<boolean>(() => undefined) : Promise.resolve(s.live.delete(name)),
    );
    const result = purgeAllCacheStorage(s);
    await vi.advanceTimersByTimeAsync(LEGACY_SW_STEP_TIMEOUT_MS + 1);
    await expect(result).resolves.toEqual(['ok']);
  });
});
