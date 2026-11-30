/**
 * FR-005 BFF auth adapter: the sign-in / refresh / sign-out / current-principal
 * surface AuthContext consumes, backed only by the same-origin web-session
 * client. It never imports or calls supabase-js (`supabase.auth` included).
 *
 * Public copy stays opaque (INV-SEC-020): a rejected credential and a malformed
 * login body both surface the same generic message.
 */
import { GENERIC_LOGIN_FAILURE } from '@/lib/auth/primary-auth-errors';
import { createBffWebSessionClient, type BffWebSessionClient } from './client';
import { BffWebSessionError, type BffWebPrincipal } from './contract';

export const BFF_RATE_LIMITED_MESSAGE = 'Too many login attempts. Please try again later.';
export const BFF_UNAVAILABLE_MESSAGE = 'Sign-in is temporarily unavailable. Please try again later.';
export const BFF_NOT_ENABLED_MESSAGE = 'This service is not enabled yet';
export const BFF_EMAIL_ONLY_MESSAGE = 'Please sign in with your email address';

export interface BffSignInResult {
  readonly error: Error | null;
  /** Null on failure, and when the session stands but operations are not enabled (ADR-007 §7). */
  readonly principal: BffWebPrincipal | null;
  /** True when signed in while the stage-two status read is not enabled: no principal exists. */
  readonly operationsNotEnabled?: boolean;
}

export interface BffAuthAdapter {
  signIn(email: string, password: string): Promise<BffSignInResult>;
  /** Rotates the session handle; resolves the refreshed principal, or null when operations are not enabled. Throws on failure. */
  refresh(): Promise<BffWebPrincipal | null>;
  /** Revokes the server session. Resolves when no live session remains. */
  signOut(): Promise<void>;
  /** Current principal from GET status, or null when there is no live session. */
  currentPrincipal(): Promise<BffWebPrincipal | null>;
  /** In-memory CSRF value for same-origin unsafe requests, or null. */
  csrfToken(): string | null;
}

function publicSignInError(error: unknown): Error {
  if (error instanceof BffWebSessionError) {
    if (error.kind === 'rate_limited') return new Error(BFF_RATE_LIMITED_MESSAGE);
    if (error.kind === 'unauthenticated' || error.kind === 'bad_request') {
      return new Error(GENERIC_LOGIN_FAILURE);
    }
  }
  // refused, unavailable, contract or an unexpected throw: no session was
  // accepted and no detail is disclosed.
  return new Error(BFF_UNAVAILABLE_MESSAGE);
}

export function createBffAuthAdapter(
  client: BffWebSessionClient = createBffWebSessionClient(),
): BffAuthAdapter {
  return {
    async signIn(email, password) {
      if (!email.includes('@')) {
        return { error: new Error(BFF_EMAIL_ONLY_MESSAGE), principal: null };
      }
      try {
        const status = await client.login(email, password);
        if (status.principal === null) {
          return { error: null, principal: null, operationsNotEnabled: true };
        }
        return { error: null, principal: status.principal };
      } catch (error) {
        return { error: publicSignInError(error), principal: null };
      }
    },

    async refresh() {
      const status = await client.refresh();
      return status.principal;
    },

    async signOut() {
      await client.logout();
    },

    async currentPrincipal() {
      try {
        const status = await client.status();
        return status.principal;
      } catch (error) {
        if (error instanceof BffWebSessionError && error.kind === 'unauthenticated') return null;
        throw error;
      }
    },

    csrfToken() {
      return client.csrfToken();
    },
  };
}

let shared: BffAuthAdapter | null = null;

/** One adapter (and one in-memory CSRF value) per page. */
export function getBffAuthAdapter(): BffAuthAdapter {
  shared ??= createBffAuthAdapter();
  return shared;
}
