/**
 * BP-GLOBAL-AC-005 / FR-006 proof: online-only transfer and progression writes. A held request
 * survives edits and double submits unchanged, and no browser persistence API is touched.
 */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...a: unknown[]) => post(...a), get: vi.fn() } }));

import { openTransfer } from '@/lib/api/learner-membership/transfers';
import { useIntentAction } from '../transfers/useTransferRequest';

const networkLoss = () => Object.assign(new Error('Network Error'), { request: {} });
const saga = { id: 't', direction: 'in', state: 'requested', completed: false, learner_id: null, counterpart_ref: 'x', created_at: 'now' };
const keyOf = (call: unknown[]) => (call[2] as { headers: Record<string, string> }).headers['Idempotency-Key'];
const bodyOf = (call: unknown[]) => call[1] as { counterpart_ref: string; intent_id: string };

beforeEach(() => {
  post.mockReset();
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('BP-GLOBAL-AC-005 FR-006 online-only writes', () => {
  it('BP-GLOBAL-AC-005 FR-006: after a lost response an edited resend still carries the original payload and the original key', async () => {
    post.mockRejectedValueOnce(networkLoss()).mockResolvedValueOnce({ data: saga });
    const { result } = renderHook(() => useIntentAction(openTransfer));
    await act(() => result.current.submit({ direction: 'in', counterpart_ref: 'school-original' }));
    expect(result.current.locked).toBe(true);
    await act(() => result.current.submit({ direction: 'in', counterpart_ref: 'school-EDITED' }));
    expect(post).toHaveBeenCalledTimes(2);
    expect(bodyOf(post.mock.calls[1]).counterpart_ref).toBe('school-original');
    expect(keyOf(post.mock.calls[1])).toBe(keyOf(post.mock.calls[0]));
    expect(bodyOf(post.mock.calls[1]).intent_id).toBe(bodyOf(post.mock.calls[0]).intent_id);
  });

  it('BP-GLOBAL-AC-005 FR-006: a double submit while the first request is in flight sends exactly one request', async () => {
    let finish: (value: unknown) => void = () => undefined;
    post.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    const { result } = renderHook(() => useIntentAction(openTransfer));
    await act(async () => {
      const first = result.current.submit({ direction: 'in', counterpart_ref: 'school-1' });
      const second = result.current.submit({ direction: 'in', counterpart_ref: 'school-1' });
      finish({ data: saga });
      await Promise.all([first, second]);
    });
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('BP-GLOBAL-AC-005 FR-006: offline submit, reconnect and a lost-response cycle never touch web storage, IndexedDB or the Cache API', async () => {
    const indexedDB = { open: vi.fn() };
    const caches = { open: vi.fn(), match: vi.fn() };
    vi.stubGlobal('indexedDB', indexedDB);
    vi.stubGlobal('caches', caches);
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const { result } = renderHook(() => useIntentAction(openTransfer));
    await act(() => result.current.submit({ direction: 'in', counterpart_ref: 'school-1' }));
    expect(post).not.toHaveBeenCalled();
    expect(result.current.failure?.kind).toBe('offline');
    onLine.mockReturnValue(true);
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    expect(post).not.toHaveBeenCalled();
    post.mockRejectedValueOnce(networkLoss());
    await act(() => result.current.submit({ direction: 'in', counterpart_ref: 'school-1' }));
    expect(post).toHaveBeenCalledTimes(1);
    expect(setItem).not.toHaveBeenCalled();
    expect(indexedDB.open).not.toHaveBeenCalled();
    expect(caches.open).not.toHaveBeenCalled();
    expect(window.localStorage.length + window.sessionStorage.length).toBe(0);
  });
});
