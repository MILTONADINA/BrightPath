import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { BffSetupLifecycle } from './bff-setup.helper';

const userId = '20000000-0000-4000-8000-000000000042';
const email = 'invitee@school.example';
const token = 'invite-token-0123456789';
const password = 'initial-passphrase-1';
const refusal = 'Setup could not be completed';

interface MockedDeps {
  invitations: { emailFor: jest.Mock };
  users: { idFor: jest.Mock };
  acceptance: { acceptInvitation: jest.Mock };
  admin: { setPassword: jest.Mock };
}

/**
 * In-memory invitation state machine: one pending row, claimed once. Like the
 * real acceptance transaction, a failure inside the before-commit hook rolls
 * the claim back, so the same link stays pending for a retry.
 */
function fakeDeps(overrides: Partial<MockedDeps> = {}) {
  let pending = true;
  const deps: MockedDeps = {
    invitations: {
      emailFor: jest.fn(async (t: string) =>
        pending && t === token ? email : null,
      ),
    },
    users: { idFor: jest.fn(async () => userId) },
    acceptance: {
      acceptInvitation: jest.fn(
        async (
          _user: unknown,
          _dto: unknown,
          options?: { beforeCommit?: () => Promise<void> },
        ) => {
          if (!pending) return { success: false, error: 'already accepted' };
          pending = false;
          try {
            await options?.beforeCommit?.();
          } catch {
            pending = true;
            return { success: false, error: 'rolled back' };
          }
          return { success: true };
        },
      ),
    },
    admin: { setPassword: jest.fn(async () => undefined) },
    ...overrides,
  };
  const store = { revokeAll: jest.fn(async () => undefined) };
  return { deps, store, lifecycle: new BffSetupLifecycle(deps, store) };
}

async function failureOf(promise: Promise<unknown>): Promise<Error | null> {
  return promise.then(
    () => null,
    (e: unknown) => (e instanceof Error ? e : new Error(String(e))),
  );
}

describe('BffSetupLifecycle (invitation setup, BP-IDENTITY-RECOVERY-001)', () => {
  it('claims the invitation, sets the password inside that claim, then revokes sessions', async () => {
    const { deps, store, lifecycle } = fakeDeps();
    await expect(lifecycle.complete(token, password)).resolves.toBeUndefined();
    expect(deps.acceptance.acceptInvitation).toHaveBeenCalledWith(
      { sub: userId, email },
      { invitationToken: token },
      { beforeCommit: expect.any(Function) },
    );
    const accepted =
      deps.acceptance.acceptInvitation.mock.invocationCallOrder[0];
    const passwordSet = deps.admin.setPassword.mock.invocationCallOrder[0];
    expect(accepted).toBeLessThan(passwordSet);
    expect(deps.admin.setPassword).toHaveBeenCalledWith(userId, password);
    expect(store.revokeAll).toHaveBeenCalledWith(userId);
  });

  it('is single use: a replayed link is refused and changes no password', async () => {
    const { deps, lifecycle } = fakeDeps();
    await lifecycle.complete(token, password);
    const replay = await failureOf(lifecycle.complete(token, password));
    expect(replay).toBeInstanceOf(BadRequestException);
    expect(replay?.message).toBe(refusal);
    expect(deps.admin.setPassword).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      'unknown or expired token',
      { invitations: { emailFor: jest.fn(async () => null) } },
    ],
    [
      'no provider account for the invited email',
      { users: { idFor: jest.fn(async () => null) } },
    ],
    [
      'acceptance refused (ceiling, email or tenant mismatch)',
      {
        acceptance: {
          acceptInvitation: jest.fn(async () => ({ success: false })),
        },
      },
    ],
  ])(
    'answers the identical generic refusal and sets no password: %s',
    async (_name, patch) => {
      const { deps, store, lifecycle } = fakeDeps(patch);
      const error = await failureOf(lifecycle.complete(token, password));
      expect(error).toBeInstanceOf(BadRequestException);
      expect(error?.message).toBe(refusal);
      expect(deps.admin.setPassword).not.toHaveBeenCalled();
      expect(store.revokeAll).not.toHaveBeenCalled();
    },
  );

  it('refuses a password over the 72-byte bound before any lookup', async () => {
    const { deps, lifecycle } = fakeDeps();
    const error = await failureOf(lifecycle.complete(token, 'é'.repeat(37)));
    expect(error?.message).toBe(refusal);
    expect(deps.invitations.emailFor).not.toHaveBeenCalled();
  });

  it('refuses malformed tokens before any lookup', async () => {
    const { deps, lifecycle } = fakeDeps();
    for (const bad of ['', 'x'.repeat(256)]) {
      const error = await failureOf(lifecycle.complete(bad, password));
      expect(error?.message).toBe(refusal);
    }
    expect(deps.invitations.emailFor).not.toHaveBeenCalled();
  });

  it('answers 503 when the invitation lookup is unavailable, never a success', async () => {
    const { deps, lifecycle } = fakeDeps({
      invitations: {
        emailFor: jest.fn(async () => {
          throw new Error('connection string leaked');
        }),
      },
    });
    const error = await failureOf(lifecycle.complete(token, password));
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect(error?.message).not.toContain('leaked');
    expect(deps.acceptance.acceptInvitation).not.toHaveBeenCalled();
  });

  it('surfaces a provider failure after acceptance without reporting success', async () => {
    const outage = new ServiceUnavailableException(
      'Identity provider is unavailable',
    );
    const { store, lifecycle } = fakeDeps({
      admin: {
        setPassword: jest.fn(async () => {
          throw outage;
        }),
      },
    });
    const error = await failureOf(lifecycle.complete(token, password));
    expect(error).toBe(outage);
    expect(store.revokeAll).not.toHaveBeenCalled();
  });

  it('a provider failure leaves the invitation claimable: the same link completes on retry', async () => {
    const outage = new ServiceUnavailableException(
      'Identity provider is unavailable',
    );
    const { deps, store, lifecycle } = fakeDeps();
    deps.admin.setPassword.mockRejectedValueOnce(outage);
    const first = await failureOf(lifecycle.complete(token, password));
    expect(first).toBe(outage);
    expect(store.revokeAll).not.toHaveBeenCalled();

    await expect(lifecycle.complete(token, password)).resolves.toBeUndefined();
    expect(deps.admin.setPassword).toHaveBeenCalledTimes(2);
    expect(deps.admin.setPassword).toHaveBeenLastCalledWith(userId, password);
    expect(store.revokeAll).toHaveBeenCalledTimes(1);
  });

  it('a session-revocation failure also leaves the link claimable for retry', async () => {
    const { deps, store, lifecycle } = fakeDeps();
    store.revokeAll.mockRejectedValueOnce(
      new ServiceUnavailableException('store unavailable'),
    );
    await expect(lifecycle.complete(token, password)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await expect(lifecycle.complete(token, password)).resolves.toBeUndefined();
    expect(deps.acceptance.acceptInvitation).toHaveBeenCalledTimes(2);
  });
});
