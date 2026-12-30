/** Compatibility API backed by the same authority AuthProvider consumes. */
import { getBffSessionClient, resetBffSessionClientForTest } from '@/lib/web-session/bff-session-client';
import { getPortalSessionMode } from '@/lib/web-session/session-mode';
import { clearCsrfProof, getCsrfProof } from '@/lib/web-session/csrf-proof';
import type { BffPrincipal } from '@/lib/web-session/bff-session-types';
import type { WebSessionPrincipal } from './web-session';
import { WebSessionError } from './web-session-helpers';

export type WebSessionEvent = 'SIGNED_IN' | 'SIGNED_OUT' | 'REFRESHED';
type Listener = (event: WebSessionEvent, principal: WebSessionPrincipal | null) => void;
const listeners = new Set<Listener>();
let unsubscribe: (() => void) | null = null;

function project(p: BffPrincipal): WebSessionPrincipal {
  return Object.freeze({ ...p, assurance: p.assurance === 'aal2' ? 'aal2' : 'aal1', mfaRequired: p.mfaRequired === true });
}
export function currentWebSessionPrincipal(): WebSessionPrincipal | null {
  if (getPortalSessionMode() === 'unavailable') return null;
  const state = getBffSessionClient().getState();
  return state.kind === 'authenticated' ? project(state.principal) : null;
}
export const currentCsrfToken = (): string | null => getPortalSessionMode() === 'unavailable' ? null : getCsrfProof();
/** Sign-ins that replaced this tab's session (BffSessionClient.signIns); 0 when the BFF session is unavailable. */
export const currentSignInGeneration = (): number =>
  getPortalSessionMode() === 'unavailable' ? 0 : getBffSessionClient().signIns.generation();
/** Whose session this browser holds (also while `unavailable`); null when none is known (cold start, fenced, out). */
export const currentSessionHolderId = (): string | null =>
  getPortalSessionMode() === 'unavailable' ? null : getBffSessionClient().holderId();
/** Resolves once no sign-in is in flight; never rejects. */
export const webSessionSignInSettled = (): Promise<void> =>
  getPortalSessionMode() === 'unavailable' ? Promise.resolve() : getBffSessionClient().signIns.settled();

export function onWebSessionChange(listener: Listener): () => void {
  if (!unsubscribe) {
    let previous: string | null = null;
    unsubscribe = getBffSessionClient().subscribe(() => {
      const principal = currentWebSessionPrincipal();
      const event = principal ? (previous === principal.userId ? 'REFRESHED' : 'SIGNED_IN') : 'SIGNED_OUT';
      previous = principal?.userId ?? null;
      for (const fn of listeners) {
        try { fn(event, principal); } catch { /* A consumer cannot alter session state. */ }
      }
    });
  }
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function webSessionLogin(email: string, password: string): Promise<WebSessionPrincipal> {
  if (getPortalSessionMode() === 'unavailable') throw new WebSessionError('disabled', 404);
  const result = await getBffSessionClient().login(email, password);
  if (result.ok && result.principal === null) throw new WebSessionError('not-enabled', 200);
  if (result.ok) return project(result.principal);
  const failure = result.reason === 'invalid' ? 'denied' : result.reason === 'throttled' ? 'throttled'
    : result.reason === 'busy' ? 'busy' : result.reason === 'disabled' ? 'disabled' : result.reason === 'rejected' ? 'refused' : 'unavailable';
  throw new WebSessionError(failure, failure === 'denied' ? 401 : failure === 'throttled' || failure === 'busy' ? 429 : 503);
}
export async function webSessionStatus(): Promise<WebSessionPrincipal | null> {
  if (getPortalSessionMode() === 'unavailable') return null;
  const state = await getBffSessionClient().status();
  if (state.kind === 'unavailable') throw new WebSessionError('unavailable', 503);
  return currentWebSessionPrincipal();
}
export async function webSessionRefresh(): Promise<WebSessionPrincipal | null> {
  if (getPortalSessionMode() === 'unavailable') throw new WebSessionError('disabled', 404);
  const outcome = await getBffSessionClient().refresh();
  if (outcome === 'refreshed') return currentWebSessionPrincipal();
  if (outcome === 'reauth_required') return null;
  throw new WebSessionError(outcome === 'throttled' ? 'throttled' : 'unavailable', 503);
}
export async function webSessionLogout(): Promise<void> {
  const outcome = await getBffSessionClient().logout();
  if (outcome !== 'revoked') throw new WebSessionError('unavailable', 503);
}
export function __resetWebSessionForTests(): void {
  unsubscribe?.();
  unsubscribe = null;
  listeners.clear();
  resetBffSessionClientForTest();
  clearCsrfProof();
}
