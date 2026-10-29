/**
 * INV-SEC-030: the portal's cookie-ceremony orchestration (step-up and password
 * change). The API and the store are fakes: this proves WHEN a request is
 * retried and WHAT the store is told, which is where a wrong guess could be
 * spent twice or a stale session could be kept.
 */
import { describe, expect, it, vi } from 'vitest';
import type {
  CeremonyApi,
  CeremonyFailureKind,
  CeremonyResult,
  PasswordChange,
  ReauthProof,
} from '@/lib/auth/web-session/ceremonies';
import type { WebSession } from '@/lib/auth/web-session/contract';
import { createCeremonyService, type CeremonySessionStore } from '@/lib/auth/web-session/ceremony-service';
import { CeremonyFailureError } from '@/lib/auth/web-session/ceremony-copy';
import { changeWebSessionPassword, reauthenticateWebSession } from '@/lib/auth/web-session/password-change';
import { csrfFor } from './web-session-fake-backend';
import { double } from '../../../helpers/test-double';

const SESSION: WebSession = {
  principal: {
    userId: '20000000-0000-4000-8000-0000000000c1',
    email: 'teacher@school.example',
    tenantId: '30000000-0000-4000-8000-0000000000c1',
    scope: 'tenant',
    mustChangePassword: false,
    emailConfirmedAt: '2026-09-01T08:00:00.000Z',
  },
  csrfToken: csrfFor('h9'),
  accessExpiresAt: '2026-10-07T09:00:00.000Z',
  idleExpiresAt: '2026-10-07T10:00:00.000Z',
  expiresAt: '2026-10-07T18:00:00.000Z',
};
const PROOF: ReauthProof = { reauthenticatedAt: '2026-10-07T08:00:00.000Z', validForSeconds: 900 };

const fail = (kind: CeremonyFailureKind): CeremonyResult<never> => ({
  ok: false,
  failure: { kind },
});
const ok = <T>(value: T): CeremonyResult<T> => ({ ok: true, value });

function harness(options: { csrf?: Array<string | null>; refreshed?: boolean; reloaded?: string | null } = {}) {
  const csrf = [...(options.csrf ?? [csrfFor('h1')])];
  const store = {
    getCsrfToken: vi.fn(async () => (csrf.length > 1 ? csrf.shift()! : (csrf[0] ?? null))),
    reloadCsrfToken: vi.fn(async () => options.reloaded ?? null),
    refresh: vi.fn(async () => options.refreshed ?? false),
    adopt: vi.fn(),
    clear: vi.fn(),
  } satisfies CeremonySessionStore;
  const api = {
    reauth: vi.fn<(csrf: string, password: string) => Promise<CeremonyResult<ReauthProof>>>(),
    changePassword: vi.fn<(csrf: string, current: string, next: string) => Promise<CeremonyResult<PasswordChange>>>(),
    requestRecovery: vi.fn(),
    completeRecovery: vi.fn(),
    completeSetup: vi.fn(),
    previewInvitation: vi.fn(),
    acceptInvitation: vi.fn(),
  };
  return { api, store, service: createCeremonyService(double<CeremonyApi>(api), store) };
}

describe('step-up and password change orchestration', () => {
  it('sends nothing without a session-bound CSRF value', async () => {
    const { api, store, service } = harness({ csrf: [null] });
    expect(await service.reauthenticate('pw')).toMatchObject({ ok: false, failure: { kind: 'unauthenticated' } });
    expect(await service.changePassword('a', 'b')).toMatchObject({ ok: false, failure: { kind: 'unauthenticated' } });
    expect(api.reauth).not.toHaveBeenCalled();
    expect(api.changePassword).not.toHaveBeenCalled();
    expect(store.adopt).not.toHaveBeenCalled();
  });

  it('never retries a wrong password: one guess spends the attempt budget once', async () => {
    const { api, store, service } = harness({ refreshed: true, reloaded: 'fresh-csrf' });
    api.reauth.mockResolvedValue(fail('current-password-invalid'));
    api.changePassword.mockResolvedValue(fail('locked'));
    expect(await service.reauthenticate('wrong')).toMatchObject({ failure: { kind: 'current-password-invalid' } });
    expect(await service.changePassword('wrong', 'new')).toMatchObject({ failure: { kind: 'locked' } });
    expect(api.reauth).toHaveBeenCalledTimes(1);
    expect(api.changePassword).toHaveBeenCalledTimes(1);
    expect(store.refresh).not.toHaveBeenCalled();
    expect(store.reloadCsrfToken).not.toHaveBeenCalled();
  });

  it('re-probes the CSRF value once after a refusal and retries once with the fresh value', async () => {
    const { api, store, service } = harness({ csrf: ['stale'], reloaded: 'fresh' });
    api.reauth.mockResolvedValueOnce(fail('refused')).mockResolvedValueOnce(ok(PROOF));
    expect(await service.reauthenticate('pw')).toEqual({ ok: true, value: PROOF });
    expect(api.reauth.mock.calls.map(([token]) => token)).toEqual(['stale', 'fresh']);
    expect(store.reloadCsrfToken).toHaveBeenCalledTimes(1);
  });

  it('does not retry a refusal when the re-probe returns the same value or nothing', async () => {
    const same = harness({ csrf: ['same'], reloaded: 'same' });
    same.api.reauth.mockResolvedValue(fail('refused'));
    expect(await same.service.reauthenticate('pw')).toMatchObject({ failure: { kind: 'refused' } });
    expect(same.api.reauth).toHaveBeenCalledTimes(1);
    const none = harness({ csrf: ['same'], reloaded: null });
    none.api.changePassword.mockResolvedValue(fail('refused'));
    expect(await none.service.changePassword('a', 'b')).toMatchObject({ failure: { kind: 'refused' } });
    expect(none.api.changePassword).toHaveBeenCalledTimes(1);
  });

  it('refreshes the session once after an expired access credential, then retries once', async () => {
    const { api, store, service } = harness({ csrf: ['old', 'new'], refreshed: true });
    api.changePassword.mockResolvedValueOnce(fail('unauthenticated')).mockResolvedValueOnce(ok({ session: SESSION }));
    expect(await service.changePassword('a', 'b')).toEqual({ ok: true, value: { signedOut: false } });
    expect(store.refresh).toHaveBeenCalledTimes(1);
    expect(api.changePassword.mock.calls.map(([token]) => token)).toEqual(['old', 'new']);
  });

  it('gives up on a session that cannot be refreshed, without a second request', async () => {
    const { api, store, service } = harness({ refreshed: false });
    api.reauth.mockResolvedValue(fail('unauthenticated'));
    expect(await service.reauthenticate('pw')).toMatchObject({ failure: { kind: 'unauthenticated' } });
    expect(api.reauth).toHaveBeenCalledTimes(1);
    expect(store.refresh).toHaveBeenCalledTimes(1);
  });

  it('adopts the replacement session after a password change', async () => {
    const { api, store, service } = harness();
    api.changePassword.mockResolvedValue(ok({ session: SESSION }));
    expect(await service.changePassword('old', 'new')).toEqual({ ok: true, value: { signedOut: false } });
    expect(store.adopt).toHaveBeenCalledWith(SESSION);
    expect(store.clear).not.toHaveBeenCalled();
  });

  it('clears local state when the password changed but no replacement session exists', async () => {
    const { api, store, service } = harness();
    api.changePassword.mockResolvedValue(ok({ session: null }));
    expect(await service.changePassword('old', 'new')).toEqual({ ok: true, value: { signedOut: true } });
    expect(store.clear).toHaveBeenCalledTimes(1);
    expect(store.adopt).not.toHaveBeenCalled();
  });

  it('leaves the session untouched when the change failed', async () => {
    const { api, store, service } = harness();
    api.changePassword.mockResolvedValue(fail('password-rejected'));
    expect(await service.changePassword('old', 'new')).toMatchObject({ ok: false });
    expect(store.adopt).not.toHaveBeenCalled();
    expect(store.clear).not.toHaveBeenCalled();
  });
});

describe('password-change helpers', () => {
  it('turns a refusal into an error carrying only the fixed copy', async () => {
    const copy = await import('@/lib/auth/web-session/ceremony-copy');
    expect(new CeremonyFailureError({ kind: 'current-password-invalid' }, 'change').message).toBe(
      copy.ceremonyFailureCopy({ kind: 'current-password-invalid' }, 'change'),
    );
    const error = new CeremonyFailureError({ kind: 'link-invalid' }, 'recovery');
    expect(error.message).toMatch(/invalid or has expired/);
    expect(error.name).toBe('CeremonyFailureError');
    // Both entry points exist and are the only way the screens reach the service.
    expect(typeof changeWebSessionPassword).toBe('function');
    expect(typeof reauthenticateWebSession).toBe('function');
  });
});
