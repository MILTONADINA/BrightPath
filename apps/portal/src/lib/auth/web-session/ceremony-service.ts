import {
  createCeremonyApi,
  type CeremonyApi,
  type CeremonyResult,
  type PasswordChange,
  type ReauthProof,
} from './ceremonies';
import type { WebSession } from './contract';
import { getWebSessionStore } from './store';

/** The slice of the web-session store the cookie ceremonies need. */
export interface CeremonySessionStore {
  getCsrfToken(): Promise<string | null>;
  reloadCsrfToken(): Promise<string | null>;
  refresh(): Promise<boolean>;
  adopt(session: WebSession): void;
  clear(): void;
}

const NO_SESSION = { ok: false, failure: { kind: 'unauthenticated' } } as const;

/**
 * INV-SEC-030: the portal's ceremony operations. Link ceremonies pass straight
 * through. The two cookie ceremonies (step-up and password change) add only
 * what a cookie request needs: the session-bound CSRF value, one CSRF re-probe
 * after a stale-value refusal and one session refresh after an expired access
 * credential. Both retries follow a refusal that happened before any effect. A
 * coded 401 (a wrong current password) is final: it is never retried, so one
 * wrong guess never spends the account's attempt budget twice.
 */
export function createCeremonyService(api: CeremonyApi, store: CeremonySessionStore) {
  async function asSession<T>(
    call: (csrf: string) => Promise<CeremonyResult<T>>,
  ): Promise<CeremonyResult<T>> {
    const csrf = await store.getCsrfToken();
    if (!csrf) return NO_SESSION;
    const result = await call(csrf);
    if (result.ok) return result;
    if (result.failure.kind === 'refused') {
      const fresh = await store.reloadCsrfToken();
      return fresh && fresh !== csrf ? call(fresh) : result;
    }
    if (result.failure.kind === 'unauthenticated' && (await store.refresh())) {
      const next = await store.getCsrfToken();
      return next ? call(next) : result;
    }
    return result;
  }

  return {
    requestRecovery: api.requestRecovery,
    completeRecovery: api.completeRecovery,
    completeSetup: api.completeSetup,
    previewInvitation: api.previewInvitation,
    acceptInvitation: api.acceptInvitation,

    /** Step-up: prove the current password; the proof is recorded on this session server-side. */
    reauthenticate(password: string): Promise<CeremonyResult<ReauthProof>> {
      return asSession((csrf) => api.reauth(csrf, password));
    },

    /**
     * Change the password of the signed-in account. Success adopts the
     * replacement session; when the server could not mint one the password
     * changed all the same, local state is cleared and the person signs in.
     */
    async changePassword(
      currentPassword: string,
      newPassword: string,
    ): Promise<CeremonyResult<{ signedOut: boolean }>> {
      const result: CeremonyResult<PasswordChange> = await asSession((csrf) =>
        api.changePassword(csrf, currentPassword, newPassword),
      );
      if (!result.ok) return result;
      if (result.value.session) {
        store.adopt(result.value.session);
        return { ok: true, value: { signedOut: false } };
      }
      store.clear();
      return { ok: true, value: { signedOut: true } };
    },
  };
}

export type CeremonyService = ReturnType<typeof createCeremonyService>;

let shared: CeremonyService | null = null;

/** Lazily created so legacy-mode builds never touch the web-session store. */
export function getCeremonyService(): CeremonyService {
  shared ??= createCeremonyService(createCeremonyApi(), getWebSessionStore());
  return shared;
}
