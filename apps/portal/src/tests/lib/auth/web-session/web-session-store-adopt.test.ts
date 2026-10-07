/**
 * INV-SEC-030 / INV-SEC-028: the replacement session a password change returns
 * is adopted into the in-memory store (and announced to the other tabs); the
 * old session's CSRF value is gone with it, and nothing reaches script-readable
 * storage.
 */
import { describe, expect, it, vi } from 'vitest';
import { createWebSessionApi } from '@/lib/auth/web-session/api';
import { parseWebSession } from '@/lib/auth/web-session/contract';
import { WebSessionStore } from '@/lib/auth/web-session/store';
import {
  EMAIL,
  FakeBffBackend,
  PASSWORD,
  USER_ID,
  channelPair,
  scriptReadableState,
} from './web-session-fake-backend';

async function replacementSession(backend: FakeBffBackend) {
  // A second sign-in stands in for the replacement the password-change route mints.
  const response = await backend.fetch('/api/v1/auth/web-session/login', {
    method: 'POST',
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const session = parseWebSession(await response.json());
  if (!session) throw new Error('fake backend returned no session');
  return session;
}

describe('WebSessionStore.adopt', () => {
  it('replaces the session and its CSRF value, and tells the other tabs to re-read the shared cookie', async () => {
    const backend = new FakeBffBackend();
    const [channelA, channelB] = channelPair();
    const instant = async () => undefined;
    const tabA = new WebSessionStore(createWebSessionApi(backend.fetch), channelA, instant);
    const tabB = new WebSessionStore(createWebSessionApi(backend.fetch), channelB, instant);
    await tabA.login(EMAIL, PASSWORD);
    await tabB.bootstrap();
    // Let tab A's own sign-in notice reach tab B while both still see the old session,
    // so the only thing left that can move tab B is the notice adopt() posts.
    await new Promise((done) => setTimeout(done, 25));
    const before = await tabA.getCsrfToken();
    expect(await tabB.getCsrfToken()).toBe(before);

    const replacement = await replacementSession(backend);
    const listener = vi.fn();
    tabA.subscribe(listener);
    tabA.adopt(replacement);

    expect(tabA.snapshot()).toMatchObject({ status: 'signed-in', principal: { userId: USER_ID } });
    expect(await tabA.getCsrfToken()).toBe(replacement.csrfToken);
    expect(replacement.csrfToken).not.toBe(before);
    // Same account: nobody is told "signed out" or "another user".
    expect(listener).not.toHaveBeenCalled();
    // Until the notice arrives tab B still holds the old session's value.
    expect(await tabB.getCsrfToken()).toBe(before);
    await vi.waitFor(async () => {
      expect(tabB.snapshot().status).toBe('signed-in');
      expect(await tabB.getCsrfToken()).toBe(replacement.csrfToken);
    });
    expect(scriptReadableState()).not.toContain(replacement.csrfToken);
  });

  it('can adopt into a signed-out store (the replacement is the session)', async () => {
    const backend = new FakeBffBackend();
    const store = new WebSessionStore(createWebSessionApi(backend.fetch), null, async () => undefined);
    const listener = vi.fn();
    store.subscribe(listener);
    expect(store.snapshot().status).toBe('unknown');
    store.adopt(await replacementSession(backend));
    expect(store.snapshot().status).toBe('signed-in');
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
