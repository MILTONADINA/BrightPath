import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetWebSessionForTests, currentCsrfToken } from '@/lib/api/auth/web-session';
import { getBffSessionClient } from './bff-session-client';
import { answerBodyOf, statusBodyOf } from './bff-preprincipal-wire.fixture';

const OLD = 'C'.repeat(43);
const ROTATED = 'R'.repeat(43);
const principal = {
  userId: '00000000-0000-4000-8000-000000000001',
  tenantId: '00000000-0000-4000-8000-000000000001',
  role: 'school_admin', mustChangePassword: false, assurance: 'aal2', mfaRequired: false,
};
const beforeRotation = { ...principal, assurance: 'aal1', mfaRequired: true };
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json' },
});
function deferred<T>() {
  let resolve: (value: T) => void = () => { throw new Error('not initialized'); };
  let reject: (reason: Error) => void = () => { throw new Error('not initialized'); };
  const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

beforeEach(() => { __resetWebSessionForTests(); });
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  __resetWebSessionForTests();
});

/** Reach the real sign-in wait AFTER refresh's early ceremony guard has passed. */
async function waitingRefresh() {
  const refreshReply = deferred<Response>();
  const loginReply = deferred<Response>();
  const loginStarted = deferred<void>();
  const waitEntered = deferred<void>();
  let reads = 0;
  let rotationStatus = 200;
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input);
    if (path.endsWith('/refresh')) return refreshReply.promise;
    if (path.endsWith('/login')) { loginStarted.resolve(); return loginReply.promise; }
    if (path.endsWith('/status')) {
      reads += 1;
      return reads <= 2
        ? response(statusBodyOf(beforeRotation, OLD))
        : response(statusBodyOf(principal, ROTATED), rotationStatus);
    }
    throw new Error(`Unexpected request: ${path}`);
  }));
  const client = getBffSessionClient();
  await client.status();
  const refreshing = client.refresh();
  const signingIn = client.login('test@example.com', 'test-password-1');
  await loginStarted.promise; // Sign-in has advanced the epoch, but has not replaced the session.
  const settledUnless = client.signIns.settledUnless.bind(client.signIns);
  const wait = vi.spyOn(client.signIns, 'settledUnless').mockImplementation((stop) => {
    const pending = settledUnless(stop); // Preserve the actual in-flight sign-in wait.
    waitEntered.resolve();
    return pending;
  });
  refreshReply.resolve(response(answerBodyOf(beforeRotation, OLD)));
  await waitEntered.promise;
  expect(wait).toHaveBeenCalledTimes(1);
  expect(reads).toBe(2);
  expect(client.signIns.generation()).toBe(0);
  expect(currentCsrfToken()).toBe(OLD);
  return {
    client, refreshing, signingIn, loginReply,
    rotate: (status = 200) => {
      rotationStatus = status;
      return client.reconcileMfaVerification(false, ROTATED);
    },
    reads: () => reads,
  };
}

function expectRotated(client: ReturnType<typeof getBffSessionClient>) {
  expect(currentCsrfToken()).toBe(ROTATED);
  expect(currentCsrfToken()).not.toBe(OLD);
  expect(client.getState()).toMatchObject({
    kind: 'authenticated', principal: { assurance: 'aal2', mfaRequired: false },
  });
}

describe('SEC-127 post-wait refresh fence', () => {
  it('fences a refresh that passed the early guard before rotation and resumes after its sign-in wait', async () => {
    const { client, refreshing, signingIn, loginReply, rotate, reads } = await waitingRefresh();
    await rotate();
    expectRotated(client);
    loginReply.resolve(response({}, 401));
    await expect(signingIn).resolves.toEqual({ ok: false, reason: 'rejected' });
    await expect(refreshing).resolves.toBe('reauth_required');
    expectRotated(client);
    expect(client.signIns.generation()).toBe(0);
    expect(reads()).toBe(3);
  });

  it.each([200, 401])('preserves the post-rotation outcome (%s) when the awaited sign-in transport rejects', async (status) => {
    const { client, refreshing, signingIn, loginReply, rotate, reads } = await waitingRefresh();
    const rotating = rotate(status);
    if (status === 200) {
      await rotating;
      expectRotated(client);
    } else {
      await expect(rotating).rejects.toThrow();
      expect(currentCsrfToken()).toBeNull();
      expect(client.getState().kind).toBe('reauth_required');
    }
    const rotatedState = client.getState();
    loginReply.reject(new Error('sign-in transport rejected'));
    await expect(signingIn).resolves.toEqual({ ok: false, reason: 'rejected' });
    await expect(refreshing).resolves.toBe('reauth_required');
    expect(client.getState()).toEqual(rotatedState);
    expect(currentCsrfToken()).toBe(status === 200 ? ROTATED : null);
    expect(currentCsrfToken()).not.toBe(OLD);
    expect(client.signIns.generation()).toBe(0);
    expect(reads()).toBe(3);
  });
});
