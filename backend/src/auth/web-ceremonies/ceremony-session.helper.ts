import type { BffSessionAuthenticator } from '../bff-session-authenticator';
import type { BffSessionStore } from '../bff-session.store';
import type { BffProviderCredentials } from '../bff-session-crypto.helper';
import type { SupabaseStrategy } from '../supabase.strategy';
import type { SessionIssuingCeremony } from './ceremony-catalogue';
import { sessionCreationDenied } from './ceremony-errors.helper';
import type {
  SessionCreationFacts,
  SessionCreationGate,
} from './session-creation.gate';

export type LivePrincipal = Awaited<
  ReturnType<BffSessionAuthenticator['authenticate']>
>;

export interface CeremonySessionDeps {
  readonly store: Pick<BffSessionStore, 'beginLogin' | 'create' | 'revoke'>;
  readonly strategy: Pick<SupabaseStrategy, 'validateProviderAccessToken'>;
  readonly authenticator: Pick<BffSessionAuthenticator, 'authenticate'>;
  readonly gate: SessionCreationGate;
  readonly lifetimes: {
    readonly idleMs: number;
    readonly absoluteMs: number;
    readonly loginAttemptMs: number;
  };
  readonly now?: () => number;
}

/**
 * Feature 42 FR-006: issue one BFF session after an enabled ceremony.
 * The gate runs twice: once on request facts before any custody write, and
 * once after live principal resolution of the new provider credentials. The
 * store always generates a NEW handle (never a presented one); the session is
 * bound to the live identity and its server-derived scope; if the final live
 * authentication fails the new session is revoked and nothing is returned, so
 * the caller sets no cookie.
 */
export async function createCeremonySession(
  deps: CeremonySessionDeps,
  ceremony: SessionIssuingCeremony,
  requestFacts: Omit<SessionCreationFacts, 'ceremony' | 'liveUserId'>,
  credentials: BffProviderCredentials,
  ref?: string,
): Promise<{ handle: string; principal: LivePrincipal; absoluteExpiresAt: Date }> {
  const now = deps.now ?? Date.now;
  const userId = requestFacts.ceremonyUserId;
  // First pass: no live principal yet; every request-shape rule must hold.
  deps.gate.assert(
    { ...requestFacts, ceremony, liveUserId: userId },
    ref,
  );
  if (userId === null) throw sessionCreationDenied();
  const attempt = await deps.store.beginLogin(
    userId,
    new Date(now() + deps.lifetimes.loginAttemptMs),
  );
  let live: LivePrincipal | null = null;
  try {
    live = await deps.strategy.validateProviderAccessToken(
      credentials.accessToken,
    );
  } catch {
    live = null;
  }
  deps.gate.assert(
    { ...requestFacts, ceremony, liveUserId: live ? live.userId : null },
    ref,
  );
  const principal = live as LivePrincipal;
  const issuedAt = now();
  const absoluteExpiresAt = new Date(issuedAt + deps.lifetimes.absoluteMs);
  const session = await deps.store.create(
    attempt,
    {
      userId,
      tenantId: principal.tenant_id ?? null,
      scope: principal.tenant_id ? 'tenant' : 'identity',
    },
    credentials,
    new Date(issuedAt + deps.lifetimes.idleMs),
    absoluteExpiresAt,
  );
  try {
    return {
      handle: session.handle,
      principal: await deps.authenticator.authenticate(session.handle),
      absoluteExpiresAt,
    };
  } catch (error) {
    await deps.store.revoke(session.handle).catch(() => undefined);
    throw error;
  }
}

/** What the browser was told at login (a client-side cache, never authority). */
export interface IssuedAuthoritySnapshot {
  readonly userId: string;
  readonly tenantId: string | null;
  readonly role: string;
}

export type AuthorityNarrowing = 'TENANT_CHANGED' | 'ROLE_CHANGED';

/**
 * FR-006 / BP-BLUEPRINT-0107-R01: on the first (and every) request the
 * authority used is the LIVE principal from BffSessionAuthenticator, never the
 * issued snapshot. This reports what narrowed so the response can tell the
 * client to discard cached state; a different subject is a hard failure.
 */
export function firstRequestAuthority(
  issued: IssuedAuthoritySnapshot,
  live: LivePrincipal,
): { principal: LivePrincipal; narrowed: AuthorityNarrowing[] } {
  if (issued.userId !== live.userId) throw sessionCreationDenied();
  const narrowed: AuthorityNarrowing[] = [];
  if ((live.tenant_id ?? null) !== issued.tenantId) narrowed.push('TENANT_CHANGED');
  if (live.role !== issued.role) narrowed.push('ROLE_CHANGED');
  return { principal: live, narrowed };
}
