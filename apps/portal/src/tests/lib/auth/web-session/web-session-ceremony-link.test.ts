/**
 * INV-SEC-030: the single-use token of an emailed link. It is read from the URL
 * fragment (invitations also from the legacy query), shape-checked, REMOVED from
 * the address bar the moment it is read, and kept only in memory.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isCeremonyToken,
  releaseCeremonyToken,
  takeCeremonyToken,
} from '@/lib/auth/web-session/ceremony-link';

const CREDENTIAL = `key1.${'A'.repeat(43)}`;
const INVITATION = 'c'.repeat(64);

function page(pathname: string, search = '', hash = '') {
  const history = { state: { from: 'x' } as unknown, replaceState: vi.fn() };
  return { location: { pathname, search, hash }, history };
}

afterEach(() => releaseCeremonyToken());

describe('takeCeremonyToken', () => {
  it('reads a credential token from the fragment and strips it from the address and history entry', () => {
    const { location, history } = page('/reset-password', '', `#token=${CREDENTIAL}`);
    expect(takeCeremonyToken('credential', location, history)).toBe(CREDENTIAL);
    expect(history.replaceState).toHaveBeenCalledTimes(1);
    expect(history.replaceState).toHaveBeenCalledWith(history.state, '', '/reset-password');
  });

  it('keeps every other parameter and only removes the token', () => {
    const { location, history } = page('/set-password', '?utm=a&b=2', `#section=1&token=${CREDENTIAL}`);
    expect(takeCeremonyToken('credential', location, history)).toBe(CREDENTIAL);
    expect(history.replaceState).toHaveBeenCalledWith(history.state, '', '/set-password?utm=a&b=2#section=1');
  });

  it('accepts the legacy ?token= query for an invitation only, and still strips it', () => {
    const invite = page('/accept-invitation', `?token=${INVITATION}`);
    expect(takeCeremonyToken('invitation', invite.location, invite.history)).toBe(INVITATION);
    expect(invite.history.replaceState).toHaveBeenCalledWith(invite.history.state, '', '/accept-invitation');
    releaseCeremonyToken();
    const credential = page('/reset-password', `?token=${CREDENTIAL}`);
    // A credential token in a query string is never honoured, but it leaves the URL.
    expect(takeCeremonyToken('credential', credential.location, credential.history)).toBeNull();
    expect(credential.history.replaceState).toHaveBeenCalledWith(credential.history.state, '', '/reset-password');
  });

  it('prefers the fragment when both carry a token', () => {
    const { location, history } = page('/accept-invitation', `?token=${'d'.repeat(64)}`, `#token=${INVITATION}`);
    expect(takeCeremonyToken('invitation', location, history)).toBe(INVITATION);
  });

  it.each([
    ['credential', 'short'],
    ['credential', `key1.${'A'.repeat(42)}`],
    ['credential', `${CREDENTIAL}extra!`],
    ['credential', ''],
    ['invitation', 'tiny'],
    ['invitation', `${'e'.repeat(15)}`],
    ['invitation', `${'e'.repeat(300)}`],
    ['invitation', `${'e'.repeat(20)}%20`],
  ] as const)('rejects a malformed %s token %#, but removes it from the address', (kind, token) => {
    const { location, history } = page('/x', '', `#token=${token}`);
    expect(takeCeremonyToken(kind, location, history)).toBeNull();
    expect(history.replaceState).toHaveBeenCalledTimes(1);
  });

  it('does nothing and returns null when the address carries no token', () => {
    const { location, history } = page('/reset-password');
    expect(takeCeremonyToken('credential', location, history)).toBeNull();
    expect(history.replaceState).not.toHaveBeenCalled();
  });

  it('keeps the token for the same page (a second initializer call) and drops it on release', () => {
    const first = page('/reset-password', '', `#token=${CREDENTIAL}`);
    expect(takeCeremonyToken('credential', first.location, first.history)).toBe(CREDENTIAL);
    const stripped = page('/reset-password');
    // React StrictMode runs initializers twice; the second call sees the stripped address.
    expect(takeCeremonyToken('credential', stripped.location, stripped.history)).toBe(CREDENTIAL);
    // Another page, or another kind, never inherits it.
    expect(takeCeremonyToken('credential', page('/set-password').location, stripped.history)).toBeNull();
    expect(takeCeremonyToken('invitation', stripped.location, stripped.history)).toBeNull();
    releaseCeremonyToken();
    expect(takeCeremonyToken('credential', stripped.location, stripped.history)).toBeNull();
  });

  it('lets a newer link replace the held one', () => {
    const first = page('/reset-password', '', `#token=${CREDENTIAL}`);
    takeCeremonyToken('credential', first.location, first.history);
    const newer = `key2.${'B'.repeat(43)}`;
    const second = page('/reset-password', '', `#token=${newer}`);
    expect(takeCeremonyToken('credential', second.location, second.history)).toBe(newer);
    expect(takeCeremonyToken('credential', page('/reset-password').location, second.history)).toBe(newer);
  });

  it('never writes the token to Web Storage or a cookie', () => {
    const { location, history } = page('/reset-password', '', `#token=${CREDENTIAL}`);
    takeCeremonyToken('credential', location, history);
    const stored = JSON.stringify([
      Object.entries(localStorage),
      Object.entries(sessionStorage),
      document.cookie,
    ]);
    expect(stored).not.toContain(CREDENTIAL);
  });
});

describe('isCeremonyToken', () => {
  it('checks the shape per kind', () => {
    expect(isCeremonyToken('credential', CREDENTIAL)).toBe(true);
    expect(isCeremonyToken('credential', INVITATION)).toBe(false);
    expect(isCeremonyToken('invitation', INVITATION)).toBe(true);
    expect(isCeremonyToken('invitation', 42)).toBe(false);
  });
});
