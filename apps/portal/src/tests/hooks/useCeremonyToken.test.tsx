/**
 * INV-SEC-030: a page holds the emailed single-use token in memory for as long
 * as it is mounted, learns of a fresh link pasted into the same tab, and does
 * not keep the token once the page is left or the ceremony is spent.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import React from 'react';
import { useCeremonyToken } from '@/hooks/useCeremonyToken';
import { takeCeremonyToken } from '@/lib/auth/web-session/ceremony-link';

const FIRST = `key1.${'A'.repeat(43)}`;
const SECOND = `key2.${'B'.repeat(43)}`;

function open(hash: string) {
  Object.assign(window.location, { pathname: '/reset-password', search: '', hash });
}
const stripped = { pathname: '/reset-password', search: '', hash: '' };
const history = { state: null, replaceState: () => undefined };

describe('useCeremonyToken', () => {
  beforeEach(() => open(`#token=${FIRST}`));
  afterEach(() => open(''));

  it('returns the token of the address it was opened from', () => {
    const { result } = renderHook(() => useCeremonyToken('credential'));
    expect(result.current.token).toBe(FIRST);
  });

  it('survives a StrictMode double render', () => {
    const { result } = renderHook(() => useCeremonyToken('credential'), { wrapper: React.StrictMode });
    expect(result.current.token).toBe(FIRST);
  });

  it('forgets the token when the page is left', () => {
    const { unmount } = renderHook(() => useCeremonyToken('credential'));
    unmount();
    expect(takeCeremonyToken('credential', stripped, history)).toBeNull();
  });

  it('drops the token once the ceremony is spent', () => {
    const { result } = renderHook(() => useCeremonyToken('credential'));
    act(() => result.current.spent());
    expect(result.current.token).toBeNull();
    expect(takeCeremonyToken('credential', stripped, history)).toBeNull();
  });

  it('picks up a fresh link pasted into the same tab, and ignores a malformed one', () => {
    const { result } = renderHook(() => useCeremonyToken('credential'));
    act(() => {
      open(`#token=${SECOND}`);
      window.dispatchEvent(new Event('hashchange'));
    });
    expect(result.current.token).toBe(SECOND);
    act(() => {
      open('#token=garbage');
      window.dispatchEvent(new Event('hashchange'));
    });
    expect(result.current.token).toBe(SECOND);
  });

  it('is null for an address without a token', () => {
    open('');
    const { result } = renderHook(() => useCeremonyToken('credential'));
    expect(result.current.token).toBeNull();
  });
});
